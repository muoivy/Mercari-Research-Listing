# Bulk Research Engine v3.1.7

## Update safely

Finish/pause active research/listing jobs first. Extract this archive and overwrite files in the currently loaded unpacked extension directory. Do not remove the extension or load a different path. Reload it in chrome://extensions, then reload the dashboard, eBay search tab, and Mercari tab (only after saving any in-progress forms). Confirm v3.1.7 in the dashboard.

## Troubleshooting

Chrome's error screen preserves historical entries. After updating, clear those entries once, then repeat Collect/Fetch or Gallery Download and try a single Save Draft. Read current errors, not stale entries. CSP policy is unchanged. Fetched eBay HTML is read in a detached inert template, not executed or attached to the dashboard. The source screenshot pointed at DOMParser; the exact live HTML and browser profile were unavailable, so the same original CSP warning could not be reproduced in the local synthetic fixture. The new parser is a preventive fix tested under strict CSP.

An empty or invalid bulk edit is reported in the UI and logged at WARN; no queue changes are applied. Real Mercari STEP_FAILED/RUN_ERROR events remain visible and now include the error cause. If listing still fails, export the Mercari diagnostic JSON or capture the expanded new error with step and message. This release does not change the listing form execution, or add gallery recovery when URLs are missing.

## Offline tests

- node --test tests/*.test.cjs
- python tests/inert-html-browser.py
- python tests/bulk-title-browser.py
- python tests/photo-fit-browser.py

The browser tests use synthetic pages and mocked APIs, not real eBay/Mercari accounts. The strict CSP test asserts no inline code execution, network requests or console/CSP violations during parsing. Actual unpacked-extension launch in this container was unavailable (no extension service worker exposed by Chromium); live verification must be done in the user's browser.
