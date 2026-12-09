# v3.3.1 validation

- Node.js regression: 63 tests passed, 0 failed (57 prior + 6 Queue repository tests). Persistent runner VM also verifies stale Start rejection.
- Targeted Chromium: 2/2 suites passed: manual-queue-browser and bulk-title-browser. Source price stability, live title counter, readiness, actual Bulk Gallery rejection, source snapshot, draft start, mapping and bulk editor regressions checked.
- Queue concurrency verified with two simulated Dashboard clients and one worker repository, plus Engine status patches, stale snapshots, atomic clear/undo and Mapping guards. Real multiple Chrome windows/service worker restart not tested for this change.
- The native Web Locks experiment was blocked by the browser environment, so the released implementation deliberately uses the existing single Service Worker message router instead. It does not use Web Locks.
- All previous functionality preserved in code except additive preflight and stricter skip behavior for completed/pending results. No live account or marketplace operation. Other Chromium suites deferred to 3.3.2.
- Conflict recovery is explicit reload, not automatic merge. Large Queue full snapshot messaging not benchmarked. Legacy original source price is unknown if not stored.
