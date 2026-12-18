---
"@platforma-open/milaboratories.mixcr-amplicon-alignment": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.workflow": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.model": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.ui": patch
"@platforma-open/milaboratories.mixcr-amplicon-alignment.kind": patch
---

- On servers that retry out-of-memory jobs, MiXCR steps first request less memory (most steps about two-thirds of today's request, align and assemble 80%); each automatic retry doubles it. Step settings show the lowered first request, or the memory per sample process when one is set
- On those servers, `exportReportsTable` requests 1 CPU and memory by sample count on the medium queue, and retries an out-of-memory run
- Small bug fixes and improvements
