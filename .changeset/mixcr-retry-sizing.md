---
"@platforma-open/milaboratories.mixcr-amplicon-alignment": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.workflow": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.model": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.ui": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.kind": patch
---

- On servers that retry out-of-memory jobs, MiXCR steps first request less memory (half the floor, 80% of the per-input rate); each automatic retry doubles it
- Small bug fixes and improvements
