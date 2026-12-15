import {
  kind,
  type BlockParams,
  type LibraryEntryDefinition,
} from "@platforma-open/milaboratories.mixcr-amplicon-alignment.kind";
import {
  createPlDataTableStateV2,
  type ImportFileHandle,
  type PlDataTableStateV2,
  type PlRef,
  type PObjectId,
} from "@platforma-sdk/model";
import { describe, expect, test } from "vitest";
import { blockDataModel } from "./index";
import { applyParams, defaultData, templateParams } from "./params";
import type { BlockData } from "./types";

const defaults = (): BlockData => blockDataModel.getDefaultData().data;

/** Params as the block receives them: through JSON, which drops undefined keys, then the kind's parser. */
const asReceived = (params: BlockParams): BlockParams =>
  kind.parseInitializationParams(JSON.parse(JSON.stringify(params)));

const ref = (blockId: string, name: string): PlRef => ({ __isRef: true, blockId, name });

const indexFile = (path: string) =>
  `index://index/${encodeURIComponent(JSON.stringify({ storageId: "library", path }))}` as ImportFileHandle;

const uploadFile = (path: string) =>
  `upload://upload/${encodeURIComponent(JSON.stringify({ localPath: path, pathSignature: "sig", sizeBytes: "10", modificationTime: "1" }))}` as ImportFileHandle;

const V_GENES = ">IGHV-test*01\nCAGGTGCAGCTGGTGCAGTCTGGGGCTGAGGTG\n";
const J_GENES = ">IGHJ-test*01\nTGGGGCCAGGGAACCCTGGTCACCGTCTCCTCA\n";

const entry: LibraryEntryDefinition = {
  name: "construct-1",
  vSequence: "CAGGTGCAGCTGGTGCAGTCTGGGGCTGAGGTGAAGAAGCCTGGGGCC",
  jSequence: "TGGGGCCAGGGAACCCTGGTCACCGTCTCCTCA",
  vAnchorPoints: {
    fr1Begin: 0,
    cdr1Begin: 6,
    fr2Begin: 12,
    cdr2Begin: 18,
    fr3Begin: 24,
    cdr3Begin: 36,
    vEnd: 48,
  },
  jAnchorPoints: { jBegin: 0, fr4Begin: 3, fr4End: 33 },
};

/** Table view state the user changed: a sort on the QC table. */
function viewedTable(): PlDataTableStateV2 {
  const state = createPlDataTableStateV2();
  return {
    ...state,
    stateCache: [
      {
        sourceId: "qc-report",
        gridState: {},
        sorting: [
          {
            column: { type: "column", id: "reads" as PObjectId },
            ascending: false,
            naAndAbsentAreLeastValues: true,
          },
        ],
        hiddenColIds: [],
        sheetsState: [],
        filtersState: null,
        defaultFiltersState: null,
      },
    ],
    pTableParams: { ...state.pTableParams, sourceId: "qc-report" },
  } as PlDataTableStateV2;
}

/** Every field the params describe set, the reference read from an `index://` FASTA file. */
function configured(): BlockData {
  return {
    ...defaults(),
    customBlockLabel: "Heavy chain amplicons",
    datasetRef: ref("block-reads", "pl7.app/sequencing/data"),
    title: "Reads (batch 2)",
    chains: "IGLight",
    tagPattern: "^(R1:*)\\^(UMI:N{12})(R2:*)",
    referenceInputMode: "fastaFile",
    referenceFileHandle: indexFile("references/heavy.fasta"),
    selectedRecordHeaders: ["IGHV-test*01", "IGHJ-test*01"],
    vGenes: V_GENES,
    jGenes: J_GENES,
    libraryFile: indexFile("libraries/custom.json.gz"),
    isLibraryFileGzipped: true,
    libraryEntries: [entry],
    buildLibraryFastaFile: indexFile("references/constructs.fasta"),
    buildLibraryVGenes: ">construct-1\nCAGGTGCAGCTG\n",
    buildLibraryJGenes: ">construct-1\nTGGGGCCAGGGA\n",
    cloneClusteringMode: "relaxed",
    assemblingFeature: "FR1Begin:FR3Begin(+40),FR3Begin(+46):FR4End",
    badQualityThreshold: 20,
    disableLowQualityMapping: true,
    imputeGermline: true,
    stopCodonTypes: ["amber", "opal"],
    stopCodonReplacements: { amber: "Q", opal: "W" },
    limitInput: 100000,
  };
}

/** What the params do not describe: machine resources, step overrides, the step-list snapshot, table view state. */
function withLocalState(data: BlockData): BlockData {
  return {
    ...data,
    perProcessMemGB: 32,
    perProcessCPUs: 8,
    stepResources: { align: { memFloor: 24, cap: 64 }, assemble: { cpuIntercept: 4 } },
    listStepsParams: {
      tagPattern: data.tagPattern,
      assemblingFeature: data.assemblingFeature,
      cloneClusteringMode: data.cloneClusteringMode,
    },
    tableState: viewedTable(),
  };
}

/** Files only this machine can open: they never reach the params. */
function withLocalFiles(data: BlockData): BlockData {
  return {
    ...data,
    referenceFileHandle: uploadFile("/home/user/heavy.fasta"),
    libraryFile: uploadFile("/home/user/library.json"),
    isLibraryFileGzipped: false,
    buildLibraryFastaFile: uploadFile("/home/user/constructs.fasta"),
  };
}

/** A pasted reference sequence, the genes parsed out of it. */
function pastedSequence(): BlockData {
  return {
    ...defaults(),
    datasetRef: ref("block-reads", "pl7.app/sequencing/data"),
    title: "Reads (batch 1)",
    librarySequence: V_GENES + J_GENES,
    vGenes: V_GENES,
    jGenes: J_GENES,
  };
}

const samples: Record<string, () => BlockData> = {
  defaults,
  configured,
  "configured, with local state": () => withLocalState(configured()),
  "configured, with local files": () => withLocalFiles(withLocalState(configured())),
  "a pasted reference sequence": pastedSequence,
};

describe("applyParams(d, templateParams(d)) is d", () => {
  for (const [name, make] of Object.entries(samples)) {
    test(name, () => {
      const data = make();
      expect(applyParams(data, asReceived(templateParams(data)))).toEqual(data);
    });
  }
});

describe("templateParams(applyParams(d, p)) does not depend on d", () => {
  for (const [paramsName, makeParams] of Object.entries(samples)) {
    for (const [dataName, makeData] of Object.entries(samples)) {
      test(`params of ${paramsName}, onto ${dataName}`, () => {
        const params = asReceived(templateParams(makeParams()));
        expect(templateParams(applyParams(makeData(), params))).toEqual(
          templateParams(applyParams(defaults(), params)),
        );
      });
    }
  }
});

describe("applyParams", () => {
  test("the data model's defaults are defaultData", () => {
    expect(defaults()).toEqual(defaultData());
  });

  test("from defaults, it builds what init built from the same params", () => {
    // `init` took the params before `applyParams` existed: each field from the params, with a
    // default for six of them, and nothing the params do not describe.
    const oldInit = (params: BlockParams | undefined): BlockData => ({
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
      disableLowQualityMapping: params?.disableLowQualityMapping,
      imputeGermline: params?.imputeGermline ?? false,
      stopCodonTypes: params?.stopCodonTypes,
      stopCodonReplacements: params?.stopCodonReplacements,
      limitInput: params?.limitInput,
      perProcessMemGB: undefined,
      perProcessCPUs: undefined,
      tableState: createPlDataTableStateV2(),
    });
    expect(defaults()).toEqual(oldInit(undefined));
    for (const params of [
      {},
      { datasetRef: ref("block-reads", "pl7.app/sequencing/data"), chains: "TCRBeta" },
      templateParams(configured()),
      templateParams(withLocalFiles(configured())),
      templateParams(pastedSequence()),
    ]) {
      const received = asReceived(params);
      expect(applyParams(defaults(), received)).toEqual(oldInit(received));
    }
  });

  test("keeps machine resources, step overrides, the step-list snapshot and the table view state", () => {
    const current = withLocalState(configured());
    const result = applyParams(current, asReceived({ chains: "TCRBeta" }));
    expect(result.perProcessMemGB).toBe(32);
    expect(result.perProcessCPUs).toBe(8);
    expect(result.stepResources).toEqual(current.stepResources);
    expect(result.listStepsParams).toEqual(current.listStepsParams);
    expect(result.tableState).toEqual(current.tableState);
  });

  test("unsets what the params leave out, and defaults the fields that have a default", () => {
    const result = applyParams(withLocalState(configured()), asReceived({ chains: "TCRBeta" }));
    expect(result.chains).toBe("TCRBeta");
    expect(result.datasetRef).toBeUndefined();
    expect(result.vGenes).toBeUndefined();
    expect(result.libraryFile).toBeUndefined();
    expect(result.isLibraryFileGzipped).toBeUndefined();
    expect(result.libraryEntries).toBeUndefined();
    expect(result.limitInput).toBeUndefined();
    expect(result.customBlockLabel).toBe("");
    expect(result.tagPattern).toBe("");
    expect(result.referenceInputMode).toBe("fastaSequence");
    expect(result.cloneClusteringMode).toBe("off");
    expect(result.assemblingFeature).toBe("VDJRegion");
    expect(result.imputeGermline).toBe(false);
  });

  test("keeps a local library file and its flag, and replaces it with one the params bring", () => {
    const current = withLocalFiles(configured());
    const kept = applyParams(current, asReceived({}));
    expect(kept.libraryFile).toBe(current.libraryFile);
    expect(kept.isLibraryFileGzipped).toBe(false);

    const libraryFile = indexFile("libraries/other.json.gz");
    const replaced = applyParams(current, asReceived({ libraryFile, isLibraryFileGzipped: true }));
    expect(replaced.libraryFile).toBe(libraryFile);
    expect(replaced.isLibraryFileGzipped).toBe(true);
  });

  test("keeps the source files and the dataset label while the params agree with them", () => {
    const current = withLocalFiles(configured());
    const result = applyParams(
      current,
      asReceived({ ...templateParams(current), chains: "TCRBeta", limitInput: 5000 }),
    );
    expect(result.title).toBe(current.title);
    expect(result.referenceFileHandle).toBe(current.referenceFileHandle);
    expect(result.selectedRecordHeaders).toEqual(current.selectedRecordHeaders);
    expect(result.buildLibraryFastaFile).toBe(current.buildLibraryFastaFile);
  });

  test("drops a source file or the dataset label once the params replace what it gave", () => {
    const current = withLocalFiles(configured());
    const result = applyParams(
      current,
      asReceived({
        ...templateParams(current),
        datasetRef: ref("block-other", "pl7.app/sequencing/data"),
        vGenes: ">IGHV-other*01\nGAGGTGCAGCTG\n",
        buildLibraryVGenes: ">construct-2\nGAGGTGCAGCTG\n",
      }),
    );
    expect(result.title).toBeUndefined();
    expect(result.referenceFileHandle).toBeUndefined();
    expect(result.selectedRecordHeaders).toBeUndefined();
    expect(result.buildLibraryFastaFile).toBeUndefined();
  });
});
