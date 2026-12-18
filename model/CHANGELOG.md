# @platforma-open/milaboratories.mixcr-amplicon-alignment.model

## 1.25.1

### Patch Changes

- 5edfdc2: - On servers that retry out-of-memory jobs, MiXCR steps first request less memory (most steps about two-thirds of today's request, align and assemble 80%); each automatic retry doubles it. Step settings show the lowered first request, or the memory per sample process when one is set
  - On those servers, `exportReportsTable` requests 1 CPU and memory by sample count on the medium queue, and retries an out-of-memory run
  - Small bug fixes and improvements
- Updated dependencies [5edfdc2]
  - @platforma-open/milaboratories.mixcr-amplicon-alignment.kind@1.1.3

## 1.25.0

### Minor Changes

- 9b39715: Declare `applyParams`, so params can be written onto an existing block: they replace the settings they describe and keep machine resources, per-step overrides, table view state and a local library file. The settings panel drops a reference file the params cleared, so its records no longer re-derive the old genes.

### Patch Changes

- 31b655d: Update the SDK: model and ui-vue 1.97.0, test 1.97.3.

## 1.24.1

## 1.24.0

### Minor Changes

- 5b95396: Size bulk (`generic-amplicon`) `assemble` memory from align's clone estimate (`estimatedInitialClones`) and aligned read count instead of the .vdjca size. An assembling feature of exactly `CDR3` takes the CDR3 row; every other feature takes the row fitted on VDJRegion. UMI runs, a global memory override, and a step override that sets more than the memory floor keep the .vdjca sizing. A step memory floor alone replaces the floor of the clone-estimate sizing, and the per-step settings show that floor for the steps it sizes.

  `align` memory floor 32 → 16 GiB, as in mixcr-clonotyping: align streams its input, and its profiled floors were 4 GiB or less.

  The sample log keeps the streams of align and the steps before it, and nests the streams of the later steps under one entry.

  Update the SDK: workflow-tengo 6.22.2, model, ui-vue and test 1.88.16, block-tools 2.19.1.

### Patch Changes

- Updated dependencies [5b95396]
  - @platforma-open/milaboratories.mixcr-amplicon-alignment.kind@1.1.2

## 1.22.1

### Patch Changes

- 992ce79: Compute the block subtitle without opening the block

  The subtitle (input dataset, chains, assembling feature) is now computed by the model from
  the block's settings, so a block that was never opened shows it too. Opening the block no
  longer changes its arguments: the dataset name is written only when the user picks the
  input. The trace label of the exported columns is unchanged. Existing blocks keep their
  subtitle and show as stale once after the update because the arguments change shape.

## 1.22.0

### Minor Changes

- 1f21b71: Run MiXCR as one exec per step, as in MiXCR Clonotyping. `mixcr analyze --dry-run-json` plans the run and the block runs each step it lists (`mixcr align`, `mixcr assemble`, `mixcr qc`, and `refineTagsAndSort` for UMI patterns), each with its own CPU and memory from one resources table, sized from the step's input. The memory and CPU overrides in Advanced Settings still apply to every step, and Advanced Settings → Per-step resources sets a memory floor per step; none of these re-runs a finished sample. The Log tab shows each step's log in run order. Samples analysed by the published block are recovered on update, not re-run, when the reference comes from FASTA or a library file. With a Build Library reference they re-run once: the library is now encoded with sorted keys, so equal entries give equal bytes. The per-sample QC filter export now runs the `memory-from-limits` MiXCR entrypoint, as the main export does, and is sized at 90 bytes of RAM per .clns byte instead of 30, so its grant rises above the 24 GiB floor from 0.18 GiB of .clns instead of 0.53 GiB. Every exec the block runs is named, prefixed "Amplicon: ", so jobs, error messages and run records say what is running; the name is part of an exec's identity, so updated projects re-run their exports once. The reference-library build is left unnamed and unchanged, so its library, an input of every MiXCR run, is reused. The cohort aggregation no longer depends on sample IDs, and the memory override no longer re-runs the QC report, so identical runs are reused across blocks and projects. Requires MiXCR 4.7.0-406.

## 1.21.4

### Patch Changes

- d2a2d6d: Release every package through npm trusted publishing (OIDC) so each package's trusted publisher is used before it expires.

## 1.21.3

### Patch Changes

- 68b01b0: QC report table no longer fails with "Invalid sorting column" when a saved sort names a column the table no longer has (e.g. the sample name column after switching the input dataset). The stale sort is dropped instead.

## 1.21.2

### Patch Changes

- 6a7fc75: Read reference FASTA files picked from a remote storage

  A FASTA picked from a data library the desktop has not mounted (an S3 bucket, for
  instance) failed with "Storage <id> is not mounted locally". The prerun now
  imports and re-exports an `index://` handle, and the UI parses those bytes.
  Applies to both the FASTA File reference input and the Build Library upload.

  When the platform cannot read the picked file (missing from the storage, storage
  unknown to the server), the picker now shows the failure instead of waiting
  indefinitely. Picking the same unparseable file twice no longer leaves the
  picker on "Reading file from storage…".

- Updated dependencies [6a7fc75]
  - @platforma-open/milaboratories.mixcr-amplicon-alignment.kind@1.1.1

## 1.21.1

### Patch Changes

- 487157f: Bump SDK dependencies: model 1.83.9, ui-vue 1.83.13, workflow-tengo 6.10.0,
  tengo-builder 4.0.26, package-builder 3.16.0, block-tools 2.15.1, test 1.83.16.

## 1.21.0

### Minor Changes

- 4bec3d6: Migrate to the V3 block model and add the block kind.

  The model moves from `BlockModel.create("Heavy")` to `BlockModelV3`: `args` and
  `uiState` merge into one `BlockData`, `argsValid` becomes checks inside the args
  projection that say why the block cannot run, and `upgradeLegacy` carries
  existing projects across. `referenceInputMode` used to exist in both halves,
  kept in step by a UI watcher; it is now a single field.

  The new kind package declares the block's init-params contract, so a project
  template can seed a configured MiXCR Amplicon Alignment block. It carries the
  input dataset, the V/J reference in whichever form it was given, and the MiXCR
  settings — but not resource allocation, view state, or the local file handles
  whose parsed contents already travel. The MiXCR settings vocabulary
  (`ReferenceInputMode`, `CloneClusteringMode`, `LibraryEntryDefinition` and the
  rest) moved into the kind, which the model re-exports.

  The args a template-created block sends are unchanged, so upgrading a project
  does not re-run MiXCR.

  SDK bumped to model 1.83.0, ui-vue 1.83.3, workflow-tengo 6.8.3.
  `samples-and-data` moves to 1.18+ for the workflow tests, since its 1.11 model
  was built against an SDK that still exported the V1 `BlockModel`.

### Patch Changes

- Updated dependencies [4bec3d6]
  - @platforma-open/milaboratories.mixcr-amplicon-alignment.kind@1.1.0

## 1.20.0

### Minor Changes

- 06d4a75: Support disjoint assembling features for germline imputation across a mid-region (FR3) gap.

  When 2×150 reads don't overlap for long-CDR3 clones, a short uncovered window is left in FR3 and those clones are dropped at assembly. The assembling feature can now be a disjoint, comma-separated list of pieces (e.g. `FR1Begin:FR3Begin(+40),FR3Begin(+46):FR4End`) that brackets the gap: each mate fully covers one piece so the clone survives, fully-covered regions are exported as-is, and the skipped FR3 window plus the full VDJRegion are germline-imputed from the assigned V/J germline on export.

  The "Assembling feature" dropdown gains a "Custom (advanced)" option that reveals a free-text field for entering an arbitrary MiXCR gene feature, including such a disjoint one.

## 1.19.6

### Patch Changes

- 8d33d3b: Migrate block onto the structurer (`block-tools structure`) and refresh the SDK toolchain: block-tools 2.12.8, model/ui-vue 1.80.8, workflow-tengo 6.8.1, tengo-builder 4.0.19. Tool-managed tsconfig/oxlint/oxfmt/turbo/block-index layout replaces the hand-maintained config.

## 1.19.5

### Patch Changes

- 2bd5020: Fixed bug in QC table when using FR1:FR4 assembling feature. SDK Update

## 1.19.4

### Patch Changes

- a44cc33: Add an option to disable low-quality read mapping

## 1.19.3

### Patch Changes

- a9c8cec: Input dropdown now requires a `pl7.app/sampleId` axis on the dataset — multiplexed (pre-demux) datasets, which carry a `pl7.app/sampleGroupId` axis instead, no longer appear as valid inputs.

  When the dropdown would be empty, the settings panel now shows an inline hint:

  - multiplexed FASTQ detected → suggest adding a `FASTQ Demultiplexing` block;
  - no FASTQ at all → suggest adding/running a `Samples & Data` block.

## 1.19.2

### Patch Changes

- c1af0a6: Set default error correction to none/off

## 1.19.1

### Patch Changes

- 86a06b3: Update clone label to id

## 1.19.0

### Minor Changes

- 00ded91: Support custom reference library

## 1.18.1

### Patch Changes

- fb02889: Removed all logic and dependencies related to \`cdr3Sequences\` from the \`mixcr-amplicon-alignment\` block.

## 1.18.0

### Minor Changes

- e2b65c7: Support custom reference library file

## 1.17.1

### Patch Changes

- cd0f414: Support custom assembling feature and imputation in amplicon alignment

## 1.17.0

### Minor Changes

- 0b08dfc: Support wildcards in reference sequence, allow to select sequences from references

## 1.16.0

### Minor Changes

- 0af1197: Allow to upload reference sequence from file

## 1.15.0

### Minor Changes

- b6a7c08: Add assembly quality threshold setting to advanced options, allowing users to control the base quality cutoff for clonotype seeding during assembly (MiXCR badQualityThreshold parameter)

## 1.14.1

### Patch Changes

- 5198666: Upgrade MiXCR to 4.7.0-300-develop, add MI_LICENSE_DEBUG env, use --use-local-temp, show loading spinner while sample list loads

## 1.14.0

### Minor Changes

- 656f2fe: stop codon replacement and dep updates

## 1.13.0

### Minor Changes

- 34824d1: mutations columns added, removed unused columns, dependency updates and migrate block code to latest layout

## 1.12.0

### Minor Changes

- 187f583: Fix repseqio fasta generation, dependencies updates

## 1.11.0

### Minor Changes

- 8c5c9ff: Support custom block title and running status

## 1.10.0

### Minor Changes

- 392f0eb: Qc report table and dependencies updates

## 1.9.1

### Patch Changes

- 507d5e2: dependencies updating including MiXCR

## 1.9.0

### Minor Changes

- 0b637f1: Possibility to choose clonotype assembling feature - VDJRegion or CDR3

## 1.8.0

### Minor Changes

- 4f1e226: export of raw mixcr data added

### Patch Changes

- 3d3e04d: updating dependencies

## 1.7.2

### Patch Changes

- ce7e72c: technical release
- b52b77d: technical release
- a21b4cc: technical release
- c468231: technical release

## 1.7.1

### Patch Changes

- 2209c82: [sdk/ui] Broken error propagation: block errors are not showing anymore

## 1.7.0

### Minor Changes

- 07e7fc7: Update frame shift behaviour, general refactoring

## 1.6.0

### Minor Changes

- db9f3fe: fix J end and updating dependencies

## 1.5.0

### Minor Changes

- 79a4e71: umi support and updating dependencies

## 1.4.0

### Minor Changes

- 3b008c0: speed up MiXCR clustering by relaxing fuzzy matching criteria or turning of clustering itself
- 3b008c0: updating SDK

## 1.3.0

### Minor Changes

- af0cbb1: Support batch system

## 1.2.0

### Minor Changes

- d17799a: support multiple sequences in fasta format as reference

## 1.1.0

### Minor Changes

- 2ac7c87: Wildcards in reference sequence and --limit-input option in MiXCR

## 1.0.1

### Patch Changes

- f04fd32: correct github wf
