import type { BlockParams } from "@platforma-open/milaboratories.mixcr-amplicon-alignment.kind";
import {
  createPlDataTableStateV2,
  isImportFileHandleIndex,
  plRefsEqual,
  type ImportFileHandle,
  type PlRef,
} from "@platforma-sdk/model";
import type { BlockData } from "./types";

/** The data of a new block, before the user or the params set anything. */
export function defaultData(): BlockData {
  return {
    customBlockLabel: "",
    datasetRef: undefined,
    title: undefined,
    chains: "IGHeavy",
    tagPattern: "",
    referenceInputMode: "fastaSequence",
    librarySequence: undefined,
    referenceFileHandle: undefined,
    selectedRecordHeaders: undefined,
    vGenes: undefined,
    jGenes: undefined,
    libraryFile: undefined,
    isLibraryFileGzipped: undefined,
    libraryEntries: undefined,
    buildLibraryFastaFile: undefined,
    buildLibraryVGenes: undefined,
    buildLibraryJGenes: undefined,
    cloneClusteringMode: "off",
    assemblingFeature: "VDJRegion",
    badQualityThreshold: undefined,
    disableLowQualityMapping: undefined,
    imputeGermline: false,
    stopCodonTypes: undefined,
    stopCodonReplacements: undefined,
    limitInput: undefined,
    perProcessMemGB: undefined,
    perProcessCPUs: undefined,
    tableState: createPlDataTableStateV2(),
  };
}

/**
 * Projects block data onto the kind's params, for template export — the inverse of
 * {@link applyParams}.
 */
export function templateParams(data: BlockData): BlockParams {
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
    disableLowQualityMapping: data.disableLowQualityMapping,
    imputeGermline: data.imputeGermline,
    stopCodonTypes: data.stopCodonTypes,
    stopCodonReplacements: data.stopCodonReplacements,
    limitInput: data.limitInput,
    // `stepResources` stays out: a per-step override is tuned to one cluster, and a template
    // may open on another.
  };
}

/**
 * Puts params onto block data — the inverse of {@link templateParams}. A block created from
 * params gets them on top of {@link defaultData}; a block reconfigured by them gets them on top
 * of its current data.
 *
 * Every field the params name is written from them; one they leave out is unset, or takes its
 * default. The library file is the exception: the projection drops a local `upload://` file, so
 * params without one say nothing about it, and the data keeps a local file and its gzip flag.
 *
 * The params never carry the files the reference genes and the hand-built library were read
 * from, nor the dataset's label. Each is kept while what the params bring matches what it was
 * read for, and dropped once it does not: a picker showing a file the genes no longer come from
 * would re-derive the old genes as soon as the user touched the record selection.
 *
 * Never projected, so kept: `perProcessMemGB`, `perProcessCPUs`, `stepResources`, the
 * `listStepsParams` snapshot and `tableState`.
 */
export function applyParams(data: BlockData, params: BlockParams): BlockData {
  const defaults = defaultData();
  const sameGenes = params.vGenes === data.vGenes && params.jGenes === data.jGenes;
  const sameBuildGenes =
    params.buildLibraryVGenes === data.buildLibraryVGenes &&
    params.buildLibraryJGenes === data.buildLibraryJGenes;
  return {
    ...data,
    customBlockLabel: params.customBlockLabel ?? defaults.customBlockLabel,
    datasetRef: params.datasetRef,
    title: sameRef(params.datasetRef, data.datasetRef) ? data.title : undefined,
    chains: params.chains ?? defaults.chains,
    tagPattern: params.tagPattern ?? defaults.tagPattern,
    referenceInputMode: params.referenceInputMode ?? defaults.referenceInputMode,
    librarySequence: params.librarySequence,
    referenceFileHandle: sameGenes ? data.referenceFileHandle : undefined,
    selectedRecordHeaders: sameGenes ? data.selectedRecordHeaders : undefined,
    vGenes: params.vGenes,
    jGenes: params.jGenes,
    ...libraryFileOf(data, params),
    libraryEntries: params.libraryEntries,
    buildLibraryFastaFile: sameBuildGenes ? data.buildLibraryFastaFile : undefined,
    buildLibraryVGenes: params.buildLibraryVGenes,
    buildLibraryJGenes: params.buildLibraryJGenes,
    cloneClusteringMode: params.cloneClusteringMode ?? defaults.cloneClusteringMode,
    assemblingFeature: params.assemblingFeature ?? defaults.assemblingFeature,
    badQualityThreshold: params.badQualityThreshold,
    disableLowQualityMapping: params.disableLowQualityMapping,
    imputeGermline: params.imputeGermline ?? defaults.imputeGermline,
    stopCodonTypes: params.stopCodonTypes,
    stopCodonReplacements: params.stopCodonReplacements,
    limitInput: params.limitInput,
  };
}

// Internals

/** The handle when it can resolve on another machine, else undefined. */
function shareableFileHandle(handle: ImportFileHandle | undefined): ImportFileHandle | undefined {
  return handle !== undefined && isImportFileHandleIndex(handle) ? handle : undefined;
}

/** The library file and its gzip flag, as {@link applyParams} writes them. */
function libraryFileOf(
  data: BlockData,
  params: BlockParams,
): Pick<BlockData, "libraryFile" | "isLibraryFileGzipped"> {
  // A file the params bring replaces the current one, flag and all.
  if (params.libraryFile !== undefined)
    return { libraryFile: params.libraryFile, isLibraryFileGzipped: params.isLibraryFileGzipped };
  // A shareable file would have been projected, so params without one unset it.
  if (shareableFileHandle(data.libraryFile) !== undefined)
    return { libraryFile: undefined, isLibraryFileGzipped: params.isLibraryFileGzipped };
  // A local file the params cannot describe: it stays, and so does the flag read off its name.
  if (data.libraryFile !== undefined)
    return { libraryFile: data.libraryFile, isLibraryFileGzipped: data.isLibraryFileGzipped };
  return {
    libraryFile: undefined,
    isLibraryFileGzipped: params.isLibraryFileGzipped ?? data.isLibraryFileGzipped,
  };
}

function sameRef(a: PlRef | undefined, b: PlRef | undefined): boolean {
  return a === undefined || b === undefined ? a === b : plRefsEqual(a, b);
}
