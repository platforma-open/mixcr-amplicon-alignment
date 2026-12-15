---
'@platforma-open/milaboratories.mixcr-amplicon-alignment.model': minor
'@platforma-open/milaboratories.mixcr-amplicon-alignment.ui': patch
'@platforma-open/milaboratories.mixcr-amplicon-alignment': patch
---

Declare `applyParams`, so params can be written onto an existing block: they replace the settings they describe and keep machine resources, per-step overrides, table view state and a local library file. The settings panel drops a reference file the params cleared, so its records no longer re-derive the old genes.
