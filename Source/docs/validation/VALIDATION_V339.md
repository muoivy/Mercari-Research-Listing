# v3.3.9 US-only Bulk Research validation

- All 13 Node.js test files executed successfully, including four additional country-policy/Queue intake cases.
- Four targeted Chromium scripts passed: bulk-location-browser.py, inert-html-browser.py, manual-queue-browser.py, listing-export-browser.py.
- Bulk-location integration uses screenshot-derived shipping DOM fixtures, mock HTTP responses and an in-memory database API double. No live eBay requests. The initial attempted isolated HTTPS origin was blocked by the environment, so the integration uses an inert page and database mocks.
- Both search modes include `LH_PrefLoc=1`. Explicit US locations pass; Pakistan, missing/conflicting location and unrelated recommendation locations cannot enter metrics/results.
- US-only CSV/JSON and resumed Gallery tested; Queue intake rejects unverified/non-US IDs. Existing Queue and Manual Research remain unaffected.
- Manifest permissions, DB schema file, Amazon gallery, Shipping and Excel generation modules byte-identical to baseline.
- Build verification and JS syntax checks passed. No direct marketplace/Mimic test.
