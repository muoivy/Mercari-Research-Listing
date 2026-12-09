# v3.1.7 — Inert HTML & readable diagnostics

- Replace fetched HTML DOMParser entry points in gallery, metrics and search with shared inert-template parsing. Never mount parsed nodes into a live document. Strip inline event attributes inside the inert fragment; preserve JSON-LD, text, and URL attributes.
- Resolve relative search item links against the trusted eBay origin, ignoring HTML base tags. Existing gallery identity checks, recommendation exclusions and HTTP handling remain unchanged.
- Keep Manifest V3's default CSP intact; no added permissions or unsafe-inline.
- Bulk edit validation (including an empty edit) reports an actionable message and logs QUEUE_BULK_REJECTED at WARN without generating a runtime console error. Unexpected errors still reach guarded().
- Mercari ERROR events still report errors; include readable step/action/cause in console text while preserving the full structured diagnostic entry.
- Preserve v3.1.6 title editor, v3.1.5 square-fit images, Listing Engine logic, Queue, IndexedDB schema and Published Registry.
- This is based on the released v3.1.6 ZIP, not the unpublished gallery recovery branch.
