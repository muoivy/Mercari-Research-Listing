# v3.4.1 validation

Baseline: mercari-research-listing-v3.4.0.zip.

- `node tools/build.mjs --check`: pass.
- `node --test tests/*.test.cjs`: 129 passed, 0 failed (121 baseline + 8 collector tests).
- `python tests/shop-research-browser.py`: pass. Actual Chromium DOM; simulated tab, storage and CDN contracts. Covers visible/hidden/out-of-scope loaders, virtualized list, changed advisory count, 100% completion UI, detail and staging regressions.
- Code diff: only Shop Reader/Collector/UI logic and dashboard scan UI changed, plus release/version metadata and test/docs. No schema or other workflow business logic changes.

Limits: loader selectors are heuristics, not a guarantee that all AJAX activity is detected. Completion refers only to the available rendered list. No live Mercari/Mimic scan performed.
