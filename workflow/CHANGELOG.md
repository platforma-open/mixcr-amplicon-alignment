# @platforma-open/milaboratories.mixcr-amplicon-alignment.workflow

## 1.25.1

### Patch Changes

- 5edfdc2: - On servers that retry out-of-memory jobs, MiXCR steps first request less memory (most steps about two-thirds of today's request, align and assemble 80%); each automatic retry doubles it. Step settings show the lowered first request, or the memory per sample process when one is set
  - On those servers, `exportReportsTable` requests 1 CPU and memory by sample count on the medium queue, and retries an out-of-memory run
  - Small bug fixes and improvements

## 1.25.0

## 1.24.1

### Patch Changes

- 11f0af6: Fix runs with a disjoint assembling feature failing with "Multiple rows with the same axis key" when clones differ only in a partly covered region

## 1.24.0

### Minor Changes

- 5b95396: Size bulk (`generic-amplicon`) `assemble` memory from align's clone estimate (`estimatedInitialClones`) and aligned read count instead of the .vdjca size. An assembling feature of exactly `CDR3` takes the CDR3 row; every other feature takes the row fitted on VDJRegion. UMI runs, a global memory override, and a step override that sets more than the memory floor keep the .vdjca sizing. A step memory floor alone replaces the floor of the clone-estimate sizing, and the per-step settings show that floor for the steps it sizes.

  `align` memory floor 32 → 16 GiB, as in mixcr-clonotyping: align streams its input, and its profiled floors were 4 GiB or less.

  The sample log keeps the streams of align and the steps before it, and nests the streams of the later steps under one entry.

  Update the SDK: workflow-tengo 6.22.2, model, ui-vue and test 1.88.16, block-tools 2.19.1.

## 1.23.1

### Patch Changes

- 739e998: Update MiXCR, RepSeq.IO to the versions with the rebuilt Docker images. The old images trust the compromised eMudhra intermediate CAs.

## 1.23.0

### Minor Changes

- 1f21b71: Run MiXCR as one exec per step, as in MiXCR Clonotyping. `mixcr analyze --dry-run-json` plans the run and the block runs each step it lists (`mixcr align`, `mixcr assemble`, `mixcr qc`, and `refineTagsAndSort` for UMI patterns), each with its own CPU and memory from one resources table, sized from the step's input. The memory and CPU overrides in Advanced Settings still apply to every step, and Advanced Settings → Per-step resources sets a memory floor per step; none of these re-runs a finished sample. The Log tab shows each step's log in run order. Samples analysed by the published block are recovered on update, not re-run, when the reference comes from FASTA or a library file. With a Build Library reference they re-run once: the library is now encoded with sorted keys, so equal entries give equal bytes. The per-sample QC filter export now runs the `memory-from-limits` MiXCR entrypoint, as the main export does, and is sized at 90 bytes of RAM per .clns byte instead of 30, so its grant rises above the 24 GiB floor from 0.18 GiB of .clns instead of 0.53 GiB. Every exec the block runs is named, prefixed "Amplicon: ", so jobs, error messages and run records say what is running; the name is part of an exec's identity, so updated projects re-run their exports once. The reference-library build is left unnamed and unchanged, so its library, an input of every MiXCR run, is reused. The cohort aggregation no longer depends on sample IDs, and the memory override no longer re-runs the QC report, so identical runs are reused across blocks and projects. Requires MiXCR 4.7.0-406.

### Patch Changes

- 847d95e: Size ptabler runs from their input bytes and aggregate the cohort clonotype table in shards, as in MiXCR Clonotyping. The cohort aggregation is split into up to 26 shards by clonotypeKey, each sized from the bytes it scans and keeps, so its peak memory no longer grows with cohort size. The per-sample export step and both Parquet imports are sized by the SDK from their input instead of a flat grant. QC counts are computed per sample, so the cohort QC run reads one row per sample instead of every clonotype table. Both exportClones runs (the main export and the per-sample QC filter export) are sized from the .clns size with a 24 GiB floor and no ceiling, instead of a flat grant; the memory override raises that floor.

## 1.22.6

### Patch Changes

- d2a2d6d: Release every package through npm trusted publishing (OIDC) so each package's trusted publisher is used before it expires.

## 1.22.5

### Patch Changes

- 887acc0: Bump mixcr to 4.7.0-403-develop. Brings the built-in gene library to RepSeq.IO v6.5 (new species and chains, corrected rabbit and macaque references) and keeps up to 15 V gene candidates per read mate in amplicon presets, so near-identical V families (rabbit IGKV) no longer lose the true gene before mates are merged.

## 1.22.4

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

## 1.22.3

### Patch Changes

- 2044115: Bump mixcr version to 4.7.0-365-develop
- de60685: Update block-tools and tengo-builder to the versions CI requires

## 1.22.2

### Patch Changes

- 487157f: Bump SDK dependencies: model 1.83.9, ui-vue 1.83.13, workflow-tengo 6.10.0,
  tengo-builder 4.0.26, package-builder 3.16.0, block-tools 2.15.1, test 1.83.16.

## 1.22.1

### Patch Changes

- 31c428d: Analyze counts input size once when sizing its memory request, cutting a run with
  31.75 GiB of reads from 191 GiB to 127 GiB.

  The 64 GiB floor is already a total-memory value for the run, so adding a
  `4 x size("reads")` term on top of it counted the input twice. RAM is now
  `clamp(4 x size("reads"), 64 GiB, 256 GiB)`. The floor, the 256 GiB ceiling, and the
  `64GiB` static fallback all behave as before.

  The analyze template's `hash_override` UUID also changes, which forces a one-time
  recompute of results cached against the previous hash. That UUID was identical to the
  one in mixcr-clonotyping, letting the backend treat two different templates as
  interchangeable; the two are now distinct.

## 1.22.0

### Minor Changes

- 06d4a75: Support disjoint assembling features for germline imputation across a mid-region (FR3) gap.

  When 2×150 reads don't overlap for long-CDR3 clones, a short uncovered window is left in FR3 and those clones are dropped at assembly. The assembling feature can now be a disjoint, comma-separated list of pieces (e.g. `FR1Begin:FR3Begin(+40),FR3Begin(+46):FR4End`) that brackets the gap: each mate fully covers one piece so the clone survives, fully-covered regions are exported as-is, and the skipped FR3 window plus the full VDJRegion are germline-imputed from the assigned V/J germline on export.

  The "Assembling feature" dropdown gains a "Custom (advanced)" option that reveals a free-text field for entering an arbitrary MiXCR gene feature, including such a disjoint one.

## 1.21.17

### Patch Changes

- 8d33d3b: Migrate block onto the structurer (`block-tools structure`) and refresh the SDK toolchain: block-tools 2.12.8, model/ui-vue 1.80.8, workflow-tengo 6.8.1, tengo-builder 4.0.19. Tool-managed tsconfig/oxlint/oxfmt/turbo/block-index layout replaces the hand-maintained config.

## 1.21.16

### Patch Changes

- dda5add: Migrate the analyze exec's RAM sizing to the fluent `exec.formula` API (workflow-tengo 6.7.0): `.memFormula(f.clamp(...))` → `.resources({ onCPU: { cpu, ram } })`. Behavior-preserving — RAM stays `clamp(64 GiB + 4·size("reads"), 64 GiB, 256 GiB)` with the same fallback.

## 1.21.15

### Patch Changes

- de84c27: Fix imputeGermline having no effect when assemblingFeature is CDR3. parseAssemblingFeature returned an empty imputed-feature list for CDR3, so no germline columns or MiXCR imputed export args were ever produced. CDR3 assembly now imputes the surrounding features (FR1, CDR1, FR2, CDR2, FR3, FR4, VDJRegion) from germline.

## 1.21.14

### Patch Changes

- c11e84c: Size MiXCR analyze memory from the input reads' file size instead of a fixed 64 GiB. The 64 GiB baseline becomes a floor; memory then grows linearly with the R1+R2 FASTQ blob size (4 bytes of RAM per byte), clamped to 256 GiB. File size is read from blob metadata (getBlobSize) with no pre-exec. The explicit "Advanced Settings" memory override is unchanged; on backends that can't evaluate resource formulas the 64 GiB floor is the static fallback.

## 1.21.13

### Patch Changes

- 481accd: Fix downstream Sequence Liabilities and Lead Selection errors with range assembling features by exporting the aminoacid assembling feature sequence.

## 1.21.12

### Patch Changes

- 2bd5020: Fixed bug in QC table when using FR1:FR4 assembling feature. SDK Update

## 1.21.11

### Patch Changes

- a44cc33: Add an option to disable low-quality read mapping

## 1.21.10

### Patch Changes

- d26daa1: Make axis label visible by default

## 1.21.9

### Patch Changes

- b3d0382: Fix `FileNotFoundException: referenceLibrary.json (Permission denied)` when running on the localfs backend. The reference-library workflow invoked `repseqio inferPoints` and `repseqio compile` with the same path for input and output (`referenceLibrary.json`). On localfs, input files are mounted read-only, so the tool could read them but the final write back failed. The output is now written to a separate file (`referenceLibrary.out.json`).

## 1.21.8

### Patch Changes

- 2ac36c0: Bump mixr version to 4.7.0-347-develop (switch back to default GC)

## 1.21.7

### Patch Changes

- b67eb61: Upgrade MiXCR to 4.7.0-343-develop — packed NucleotideSequence storage for 4x memory reduction

## 1.21.6

### Patch Changes

- a463f4f: Fix memory allocation for aggregation step and correct GB/GiB unit mismatch across all workflow templates

## 1.21.5

### Patch Changes

- 4a61ea6: update limits

## 1.21.4

### Patch Changes

- b93d463: fix memory for export

## 1.21.3

### Patch Changes

- 637e770: fix memory for export

## 1.21.2

### Patch Changes

- 86a06b3: Update clone label to id

## 1.21.1

### Patch Changes

- bbefce5: Upgrade MiXCR to 4.7.0-317-develop — increases JVM non-heap memory headroom to fix OOM on export

## 1.21.0

### Minor Changes

- 00ded91: Support custom reference library

## 1.20.1

### Patch Changes

- fb02889: Removed all logic and dependencies related to \`cdr3Sequences\` from the \`mixcr-amplicon-alignment\` block.

## 1.20.0

### Minor Changes

- e2b65c7: Support custom reference library file

## 1.19.9

### Patch Changes

- 2149d28: Fix column naming for range assembling features (e.g. CDR1:CDR3, FR2:FR4) without imputation.

  When using a range assembling feature without "Impute non-covered part", the workflow would fail with
  "column nSeqVDJRegion does not exist in export" because VDJRegion is never exported for non-full-range features.

  Changes:

  - Use the assembling feature itself as clonotype key column when VDJRegion is unavailable
  - Fix column naming to match MiXCR output format (e.g. `CDR1_TO_FR4` instead of `{CDR1Begin:FR4End}`)
  - Add unit tests covering column naming for all assembling feature variants with/without imputation

## 1.19.8

### Patch Changes

- cd0f414: Support custom assembling feature and imputation in amplicon alignment

## 1.19.7

### Patch Changes

- Updated dependencies [0b08dfc]
  - @platforma-open/milaboratories.mixcr-amplicon-alignment.software@1.2.0

## 1.19.6

### Patch Changes

- 8fb37ed: Increase memory limit for mixcr export step to avoid OOM

## 1.19.5

### Patch Changes

- 3881c3e: Upgrade MiXCR to 4.7.0-309-develop

## 1.19.4

### Patch Changes

- 0f80c38: Add minimalQuality arg to mixcr tool

## 1.19.3

### Patch Changes

- 8685e8d: Add new mutation columns

## 1.19.2

### Patch Changes

- 4aeac00: Link memory limits of downstream operations (XSV conversion, MiXCR export, PTabler) to user-specified perProcessMemGB override to prevent over-scheduling on local runs

## 1.19.1

### Patch Changes

- f8abb41: Switch MiXCR software endpoint from `main` to `memory-from-limits` for analyze and export steps to respect block memory quota instead of using MaxRAMPercentage

## 1.19.0

### Minor Changes

- b6a7c08: Add assembly quality threshold setting to advanced options, allowing users to control the base quality cutoff for clonotype seeding during assembly (MiXCR badQualityThreshold parameter)

## 1.18.1

### Patch Changes

- 5198666: Upgrade MiXCR to 4.7.0-300-develop, add MI_LICENSE_DEBUG env, use --use-local-temp, show loading spinner while sample list loads

## 1.18.0

### Minor Changes

- 656f2fe: stop codon replacement and dep updates

### Patch Changes

- Updated dependencies [656f2fe]
  - @platforma-open/milaboratories.mixcr-amplicon-alignment.software@1.1.0

## 1.17.0

### Minor Changes

- 34824d1: mutations columns added, removed unused columns, dependency updates and migrate block code to latest layout

## 1.16.0

### Minor Changes

- 187f583: Fix repseqio fasta generation, dependencies updates

## 1.15.0

### Minor Changes

- a08b796: multiple UMI bug fix

## 1.14.0

### Minor Changes

- 392f0eb: Qc report table and dependencies updates

## 1.13.2

### Patch Changes

- f4d0ddb: Fix issue after update

## 1.13.1

### Patch Changes

- 507d5e2: dependencies updating including MiXCR

## 1.13.0

### Minor Changes

- 0b637f1: Possibility to choose clonotype assembling feature - VDJRegion or CDR3

## 1.12.0

### Minor Changes

- 75ca0ce: change isProductive column values to true and false, sdk update

## 1.11.0

### Minor Changes

- 4f1e226: export of raw mixcr data added

### Patch Changes

- 3d3e04d: updating dependencies

## 1.10.3

### Patch Changes

- fb7d933: Support parquet format (update SDK)

## 1.10.2

### Patch Changes

- ce7e72c: technical release
- b52b77d: technical release
- a21b4cc: technical release
- c468231: technical release

## 1.10.1

### Patch Changes

- 2209c82: [sdk/ui] Broken error propagation: block errors are not showing anymore

## 1.10.0

### Minor Changes

- 07e7fc7: Update frame shift behaviour, general refactoring

## 1.9.0

### Minor Changes

- db9f3fe: fix J end and updating dependencies

## 1.8.0

### Minor Changes

- 79a4e71: umi support and updating dependencies

## 1.7.0

### Minor Changes

- 3b008c0: speed up MiXCR clustering by relaxing fuzzy matching criteria or turning of clustering itself
- 3b008c0: updating SDK

## 1.6.0

### Minor Changes

- 2af4406: Removed unused software import

## 1.5.0

### Minor Changes

- af0cbb1: Support batch system

## 1.4.0

### Minor Changes

- d17799a: support multiple sequences in fasta format as reference

## 1.3.0

### Minor Changes

- b3bcb06: support lanes and index read

## 1.2.0

### Minor Changes

- 86528bc: add only productive option to mixcr export

## 1.1.0

### Minor Changes

- 2ac7c87: Wildcards in reference sequence and --limit-input option in MiXCR

## 1.0.1

### Patch Changes

- f04fd32: correct github wf
