import { kind } from "@platforma-open/milaboratories.mixcr-amplicon-alignment.kind";
import type {
  FutureRef,
  InferHrefType,
  InferOutputsType,
  LocalBlobHandleAndSize,
  RenderCtx,
} from "@platforma-sdk/model";
import type { ImportFileHandle } from "@platforma-sdk/model";
import {
  BlockModelV3,
  ColumnsCollection,
  createPlDataTableStateV2,
  createPlDataTableV3,
  DataModelBuilder,
  isImportFileHandleIndex,
  isPColumnSpec,
  parseResourceMap,
  RT_RESOURCE_MAP,
  type PColumnKey,
  type PColumnResourceMapData,
  type TreeNodeAccessor,
} from "@platforma-sdk/model";
import { ProgressPrefix } from "./progress";
import { dropEmptyOverrides, StepResources, type StepDefaults } from "./step-resources";
import type {
  BlockArgs,
  BlockData,
  BlockDataV20260903,
  ExportedFile,
  LegacyBlockArgs,
  LegacyBlockUiState,
} from "./types";

export * from "./types";

const blockDataModel = new DataModelBuilder({ kind })
  .from<BlockDataV20260903>("V20260903")
  .upgradeLegacy<LegacyBlockArgs, LegacyBlockUiState>(({ args, uiState }) => ({
    customBlockLabel: args?.customBlockLabel ?? "",
    defaultBlockLabel: args?.defaultBlockLabel ?? "",
    datasetRef: args?.datasetRef,
    title: args?.title,
    chains: args?.chains ?? "IGHeavy",
    tagPattern: args?.tagPattern ?? "",
    // Pre-V3 this lived in both args and uiState, kept in step by a watcher.
    // The UI copy is the one the user edited, so it wins where they disagree.
    referenceInputMode: uiState?.referenceInputMode ?? args?.referenceInputMode ?? "fastaSequence",
    librarySequence: uiState?.librarySequence,
    referenceFileHandle: args?.referenceFileHandle,
    selectedRecordHeaders: uiState?.selectedRecordHeaders,
    vGenes: args?.vGenes,
    jGenes: args?.jGenes,
    libraryFile: args?.libraryFile,
    isLibraryFileGzipped: args?.isLibraryFileGzipped,
    libraryEntries: args?.libraryEntries,
    buildLibraryFastaFile: uiState?.buildLibraryFastaFile,
    buildLibraryVGenes: args?.buildLibraryVGenes,
    buildLibraryJGenes: args?.buildLibraryJGenes,
    cloneClusteringMode: args?.cloneClusteringMode ?? "off",
    assemblingFeature: args?.assemblingFeature ?? "VDJRegion",
    badQualityThreshold: args?.badQualityThreshold,
    vMinScore: args?.vMinScore,
    disableLowQualityMapping: args?.disableLowQualityMapping,
    imputeGermline: args?.imputeGermline ?? false,
    stopCodonTypes: args?.stopCodonTypes,
    stopCodonReplacements: args?.stopCodonReplacements,
    limitInput: args?.limitInput,
    perProcessMemGB: args?.perProcessMemGB,
    perProcessCPUs: args?.perProcessCPUs,
    tableState: uiState?.tableState ?? createPlDataTableStateV2(),
  }))
  // The old label joined `title` with chains and assembling feature; the
  // subtitle now builds the same text from those fields.
  .migrate<BlockData>("V20261106", ({ defaultBlockLabel: _, ...rest }) => rest)
  // A block created from a template starts on the params its kind accepted; one
  // created by hand gets the same defaults `withArgs`/`withUiState` used to set.
  // The fields the contract leaves out are all either derived by the UI from
  // what is here (`selectedRecordHeaders`), written when the user picks the
  // dataset (`title`), or machine-local (`perProcessMemGB`, `perProcessCPUs`,
  // `tableState`).
  .init(({ params }) => ({
    customBlockLabel: params?.customBlockLabel ?? "",
    datasetRef: params?.datasetRef,
    title: undefined,
    chains: params?.chains ?? "IGHeavy",
    tagPattern: params?.tagPattern ?? "",
    referenceInputMode: params?.referenceInputMode ?? "fastaSequence",
    librarySequence: params?.librarySequence,
    referenceFileHandle: undefined,
    selectedRecordHeaders: undefined,
    vGenes: params?.vGenes,
    jGenes: params?.jGenes,
    libraryFile: params?.libraryFile,
    isLibraryFileGzipped: params?.isLibraryFileGzipped,
    libraryEntries: params?.libraryEntries,
    buildLibraryFastaFile: undefined,
    buildLibraryVGenes: params?.buildLibraryVGenes,
    buildLibraryJGenes: params?.buildLibraryJGenes,
    cloneClusteringMode: params?.cloneClusteringMode ?? "off",
    assemblingFeature: params?.assemblingFeature ?? "VDJRegion",
    badQualityThreshold: params?.badQualityThreshold,
    vMinScore: params?.vMinScore,
    disableLowQualityMapping: params?.disableLowQualityMapping,
    imputeGermline: params?.imputeGermline ?? false,
    stopCodonTypes: params?.stopCodonTypes,
    stopCodonReplacements: params?.stopCodonReplacements,
    limitInput: params?.limitInput,
    perProcessMemGB: undefined,
    perProcessCPUs: undefined,
    tableState: createPlDataTableStateV2(),
  }));

// Reads one prerun export made by `exportIndexHandle` in `prerun.tpl.tengo`.
//
// A failed import (object missing from the storage, storage unknown to the
// server) errors the blob field, and resolving an errored field throws. Caught
// here so the message travels under the same `source` stamp as the bytes would:
// the picker can then show it against the pick it belongs to and drop it once
// the pick changes. Left to propagate, it lands in the block-wide error banner
// with no link to the picker. The `source` resource is plain JSON and never
// errors, so it is read outside the try.
function exportedFile(
  ctx: RenderCtx<BlockArgs, BlockData>,
  fileField: string,
  sourceField: string,
): ExportedFile<FutureRef<LocalBlobHandleAndSize | undefined>> | undefined {
  const source = ctx.prerun
    ?.resolve({ field: sourceField, allowPermanentAbsence: true })
    ?.getDataAsJsonOrUndefined<string>();
  if (source === undefined) return undefined;
  try {
    const blob = ctx.prerun
      ?.resolve({ field: fileField, assertFieldType: "Input", allowPermanentAbsence: true })
      ?.getFileHandle();
    return blob === undefined ? undefined : { source, blob };
  } catch (e) {
    return { source, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * The input field `field` of `map`, or undefined while it is unset or when it carries an error.
 * A step that failed, or the steps that never ran after it, must not hide the logs of the others.
 */
function resolveUnlessErrored(map: TreeNodeAccessor, field: string): TreeNodeAccessor | undefined {
  try {
    return map.resolve({ field, assertFieldType: "Input" });
  } catch {
    return undefined;
  }
}

/**
 * Reads the per-sample `logs` column. A sample's value is one log stream, or a map of streams
 * keyed by MiXCR step for a run split into one command per step. A run that waits for the align
 * report nests the map of the later steps as one entry of that map; it is flattened here.
 * Entries are keyed [sampleId] or [sampleId, step].
 */
function parseSampleLogs<T>(
  acc: TreeNodeAccessor | undefined,
  parse: (acc: TreeNodeAccessor) => T | undefined,
): PColumnResourceMapData<NonNullable<T>> | undefined {
  if (acc === undefined) return undefined;
  const data: { key: PColumnKey; value: NonNullable<T> }[] = [];
  // Adds the streams of a step map under `prefix`; returns whether every step is in.
  const addSteps = (steps: TreeNodeAccessor, prefix: PColumnKey): boolean => {
    let complete = steps.getInputsLocked();
    for (const stepKey of steps.listInputFields()) {
      const step = resolveUnlessErrored(steps, stepKey);
      if (step === undefined) {
        complete = false;
      } else if (step.resourceType.name === RT_RESOURCE_MAP) {
        complete = addSteps(step, prefix) && complete;
      } else {
        const value = parse(step);
        if (value === undefined || value === null) complete = false;
        else data.push({ key: [...prefix, ...(JSON.parse(stepKey) as PColumnKey)], value });
      }
    }
    return complete;
  };
  let isComplete = acc.getInputsLocked();
  for (const sampleKey of acc.listInputFields()) {
    const sample = resolveUnlessErrored(acc, sampleKey);
    if (sample === undefined) {
      isComplete = false;
      continue;
    }
    const key = JSON.parse(sampleKey) as PColumnKey;
    if (sample.resourceType.name === RT_RESOURCE_MAP) {
      isComplete = addSteps(sample, key) && isComplete;
    } else {
      const value = parse(sample);
      if (value === undefined || value === null) isComplete = false;
      else data.push({ key, value });
    }
  }
  return { isComplete, data };
}

export const platforma = BlockModelV3.create({ dataModel: blockDataModel, kind })

  .args<BlockArgs>((data) => {
    // Was `.argsValid` before V3: the same conditions, now stated as the reason
    // the block cannot run rather than a bare false.
    if (data.datasetRef === undefined) throw new Error("Input dataset is required");
    // A "Custom (advanced)" assembling feature left empty would reach
    // parseAssemblingFeature and panic.
    if (data.assemblingFeature !== undefined && data.assemblingFeature.trim() === "")
      throw new Error("Assembling feature is required");
    if (data.referenceInputMode === "libraryFile" && data.libraryFile === undefined)
      throw new Error("Library file is required");
    if (data.referenceInputMode === "buildLibrary" && (data.libraryEntries?.length ?? 0) === 0)
      throw new Error("At least one library entry is required");
    if (
      data.referenceInputMode !== "libraryFile" &&
      data.referenceInputMode !== "buildLibrary" &&
      data.librarySequence === undefined &&
      data.vGenes === undefined
    )
      throw new Error("A V/J reference is required");
    const stepResources = StepResources.safeParse(data.stepResources ?? {});
    if (!stepResources.success)
      throw new Error(
        `Per-step resources: ${stepResources.error.issues.map((i) => i.message).join("; ")}`,
      );

    return toArgs(data);
  })

  // Prerun renders the library preview in `buildLibrary` mode, and must keep
  // doing so while the main args are still incomplete — so it takes the same
  // projection without the checks above.
  //
  // `buildLibraryFastaFile` rides along here and nowhere else. The main workflow
  // never reads it, and production args are hashed to decide whether MiXCR
  // re-runs — a picker the user swaps for a file with identical genes must not
  // invalidate an alignment. Only the prerun needs the handle, to import a
  // storage the desktop cannot read off disk.
  //
  // `stepResources` stays out: the prerun never reads it. The fields that shape the step list
  // reach the prerun as the snapshot taken when the list was asked for, so the plan runs once per
  // click and never for an operator who did not ask.
  .prerunArgs((data) => ({
    ...toArgs(data),
    stepResources: undefined,
    buildLibraryFastaFile: data.buildLibraryFastaFile,
    listSteps: data.listStepsParams,
  }))

  // Inverse of the kind's init-params contract.
  .templateParams((data) => {
    // An `upload://` handle is signed by the desktop that opened the file
    // dialog and resolves nowhere else, so only an `index://` one travels —
    // and `isLibraryFileGzipped`, read off that file's name, travels with it.
    const libraryFile = shareableFileHandle(data.libraryFile);
    return {
      customBlockLabel: data.customBlockLabel,
      datasetRef: data.datasetRef,
      chains: data.chains,
      tagPattern: data.tagPattern,
      referenceInputMode: data.referenceInputMode,
      librarySequence: data.librarySequence,
      vGenes: data.vGenes,
      jGenes: data.jGenes,
      libraryFile,
      isLibraryFileGzipped: libraryFile === undefined ? undefined : data.isLibraryFileGzipped,
      libraryEntries: data.libraryEntries,
      buildLibraryVGenes: data.buildLibraryVGenes,
      buildLibraryJGenes: data.buildLibraryJGenes,
      cloneClusteringMode: data.cloneClusteringMode,
      assemblingFeature: data.assemblingFeature,
      badQualityThreshold: data.badQualityThreshold,
      vMinScore: data.vMinScore,
      disableLowQualityMapping: data.disableLowQualityMapping,
      imputeGermline: data.imputeGermline,
      stopCodonTypes: data.stopCodonTypes,
      stopCodonReplacements: data.stopCodonReplacements,
      limitInput: data.limitInput,
      // `stepResources` stays out: a per-step override is tuned to one cluster, and a template
      // may open on another.
    };
  })

  .output("qc", (ctx) => {
    const acc = ctx.outputs?.resolve("qc");
    if (!acc || !acc.getInputsLocked()) return undefined;
    return parseResourceMap(acc, (acc) => acc.getFileHandle(), true);
  })

  .output("reports", (ctx) =>
    parseResourceMap(ctx.outputs?.resolve("reports"), (acc) => acc.getFileHandle(), false),
  )

  // Keys are [sampleId] for the single log of a result from before the split, and
  // [sampleId, step] for a split run.
  .output("logs", (ctx) => {
    return ctx.outputs !== undefined
      ? parseSampleLogs(ctx.outputs?.resolve("logs"), (acc) => acc.getLogHandle())
      : undefined;
  })

  .output("progress", (ctx) => {
    return ctx.outputs !== undefined
      ? parseSampleLogs(ctx.outputs?.resolve("logs"), (acc) => acc.getProgressLog(ProgressPrefix))
      : undefined;
  })

  // The steps of a run with their default rules, planned before any run.
  .output("stepDefaults", (ctx) =>
    ctx.prerun
      ?.resolve({ field: "stepDefaults", assertFieldType: "Input", allowPermanentAbsence: true })
      ?.getDataAsJson<StepDefaults>(),
  )

  .output("referenceLibrary", (ctx) => {
    return ctx.outputs !== undefined
      ? ctx.outputs
          ?.resolve({
            field: "referenceLibrary",
            assertFieldType: "Input",
            allowPermanentAbsence: true,
          })
          ?.getRemoteFileHandle()
      : undefined;
  })

  .output("debugOutput", (ctx) => {
    return ctx.outputs !== undefined
      ? ctx.outputs
          ?.resolve({ field: "debugOutput", assertFieldType: "Input", allowPermanentAbsence: true })
          ?.getLogHandle()
      : undefined;
  })

  .output("started", (ctx) => ctx.outputs !== undefined)

  .output("done", (ctx) => {
    return ctx.outputs !== undefined
      ? parseResourceMap(ctx.outputs?.resolve("clns"), (_acc) => true, false).data.map(
          (e) => e.key[0] as string,
        )
      : undefined;
  })

  // The FASTA the user picked, re-exported by the prerun. Only present for an
  // `index://` handle: a storage the desktop cannot read off disk is the one case
  // where the UI has no other route to the bytes. Read by `useRemoteFileBytes`.
  //
  // `source` is the handle the prerun imported. It travels with the blob, or with
  // the failure, because the UI must be able to drop an export belonging to a
  // pick the user has already replaced. Both halves or nothing: bytes whose
  // origin is unknown cannot be matched against the current pick, and applying
  // them unmatched is what loses a user's reference.
  .output("referenceFasta", (ctx) => exportedFile(ctx, "referenceFasta", "referenceFastaSource"))

  // Same, for the Build Library tab's FASTA upload.
  .output("buildLibraryFasta", (ctx) =>
    exportedFile(ctx, "buildLibraryFasta", "buildLibraryFastaSource"),
  )

  .output("prerunLibrary", (ctx) =>
    ctx.prerun
      ?.resolve({
        field: "referenceLibrary",
        assertFieldType: "Input",
        allowPermanentAbsence: true,
      })
      ?.getFileHandle(),
  )

  .retentiveOutput("inputOptions", (ctx) => {
    return ctx.resultPool.getOptions((v) => {
      if (!isPColumnSpec(v)) return false;
      const domain = v.domain;
      return (
        v.name === "pl7.app/sequencing/data" &&
        (v.valueType as string) === "File" &&
        domain !== undefined &&
        (domain["pl7.app/fileExtension"] === "fasta" ||
          domain["pl7.app/fileExtension"] === "fasta.gz" ||
          domain["pl7.app/fileExtension"] === "fastq" ||
          domain["pl7.app/fileExtension"] === "fastq.gz") &&
        v.axesSpec.some((a) => a.name === "pl7.app/sampleId")
      );
    });
  })

  .retentiveOutput("hasMultiplexedFastq", (ctx) => {
    return (
      ctx.resultPool.getOptions((v) => {
        if (!isPColumnSpec(v)) return false;
        const domain = v.domain;
        return (
          v.name === "pl7.app/sequencing/data" &&
          (v.valueType as string) === "File" &&
          domain !== undefined &&
          (domain["pl7.app/fileExtension"] === "fasta" ||
            domain["pl7.app/fileExtension"] === "fasta.gz" ||
            domain["pl7.app/fileExtension"] === "fastq" ||
            domain["pl7.app/fileExtension"] === "fastq.gz") &&
          v.axesSpec.some((a) => a.name === "pl7.app/sampleGroupId")
        );
      }).length > 0
    );
  })

  .output("sampleLabels", (ctx): Record<string, string> | undefined => {
    const inputRef = ctx.data.datasetRef;
    if (inputRef === undefined) return undefined;

    const spec = ctx.resultPool.getPColumnSpecByRef(inputRef);
    if (spec === undefined) return undefined;

    return ctx.resultPool.findLabelsForColumnAxis(spec, 0);
  })

  .output("rawTsvs", (ctx) => {
    if (ctx.outputs === undefined) return undefined;
    const pCols = ctx.outputs?.resolve("clonotypeTables")?.getPColumns();
    if (pCols === undefined) {
      return undefined;
    }
    return pCols
      .map((pCol) => {
        return {
          ...pCol,
          id: (JSON.parse(pCol.id) as { name: string }).name,
          data: parseResourceMap(pCol.data, (acc) => acc.getRemoteFileHandle(), false),
        };
      })
      .filter((pCol) => pCol.data.isComplete)
      .map((pCol) => {
        return {
          ...pCol,
          data: pCol.data.data,
        };
      });
  })

  // QC report table, keyed by sampleId. Every sample has a clonotype count (0 when
  // nothing assembled), so that column carries the rows. Exactly one primary: the
  // label columns (e.g. sample names) are looked up once per primary, so several
  // would repeat them.
  .outputWithStatus("pt", (ctx) => {
    const qcReport = ctx.outputs?.resolve({
      field: "qcReportTable",
      assertFieldType: "Input",
      allowPermanentAbsence: true,
    });
    if (qcReport === undefined) {
      return undefined;
    }
    const columns = ColumnsCollection([qcReport]);
    const primary = {
      name: [{ type: "exact" as const, value: "mixcr.com/reports/totalClonotypes" }],
    };
    return createPlDataTableV3(ctx, {
      primaryColumns: columns.filter({ include: primary }).getColumns(),
      columns: columns.filter({ exclude: primary }).getColumns(),
      tableState: ctx.data.tableState,
    });
  })

  .sections((_ctx) => {
    return [
      { type: "link", href: "/", label: "Main" },
      { type: "link", href: "/qc-report-table", label: "QC Report Table" },
    ];
  })

  .output("isRunning", (ctx) => ctx.outputs?.getIsReadyOrError() === false)

  .output(
    "libraryUploadProgress",
    (ctx) =>
      ctx.outputs
        ?.resolve({ field: "libraryImportHandle", allowPermanentAbsence: true })
        ?.getImportProgress(),
    { isActive: true },
  )

  .title(() => "MiXCR Amplicon Alignment")

  .subtitle(
    (ctx) =>
      ctx.data.customBlockLabel ||
      [ctx.data.title, labelFromParams(ctx.data)].filter(Boolean).join(" - "),
  )

  .done();

export type BlockOutputs = InferOutputsType<typeof platforma>;
export type Href = InferHrefType<typeof platforma>;
export * from "./progress";
export * from "./qc";
export * from "./reports";
export * from "./step-resources";

// Internals

/**
 * Everything the workflow reads, projected without validation so `prerunArgs`
 * can share it.
 */
function toArgs(data: BlockData): BlockArgs {
  return {
    customBlockLabel: data.customBlockLabel,
    datasetRef: data.datasetRef,
    chains: data.chains,
    title: data.title,
    tagPattern: data.tagPattern,
    vGenes: data.vGenes,
    jGenes: data.jGenes,
    limitInput: data.limitInput,
    perProcessMemGB: data.perProcessMemGB,
    perProcessCPUs: data.perProcessCPUs,
    stepResources: dropEmptyOverrides(data.stepResources),
    cloneClusteringMode: data.cloneClusteringMode,
    assemblingFeature: data.assemblingFeature,
    badQualityThreshold: data.badQualityThreshold,
    vMinScore: data.vMinScore,
    disableLowQualityMapping: data.disableLowQualityMapping,
    stopCodonTypes: data.stopCodonTypes,
    stopCodonReplacements: data.stopCodonReplacements,
    referenceFileHandle: data.referenceFileHandle,
    libraryFile: data.libraryFile,
    isLibraryFileGzipped: data.isLibraryFileGzipped,
    imputeGermline: data.imputeGermline,
    libraryEntries: data.libraryEntries,
    buildLibraryVGenes: data.buildLibraryVGenes,
    buildLibraryJGenes: data.buildLibraryJGenes,
    referenceInputMode: data.referenceInputMode,
  };
}

/** The settings that tell two alignments of the same dataset apart. */
function labelFromParams(data: BlockData): string {
  return [data.chains, data.assemblingFeature].filter(Boolean).join(" - ");
}

/** The handle when it can resolve on another machine, else undefined. */
function shareableFileHandle(handle: ImportFileHandle | undefined): ImportFileHandle | undefined {
  return handle !== undefined && isImportFileHandleIndex(handle) ? handle : undefined;
}
