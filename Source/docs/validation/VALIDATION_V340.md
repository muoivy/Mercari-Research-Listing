# v3.4.0 validation

Baseline: exact `mercari-research-listing-v3.3.20.zip`.

- `node tools/build.mjs --check`: pass.
- `node --test tests/*.test.cjs`: 121 passed / 0 failed (113 baseline + 8 new).
- `python tests/shop-research-browser.py`: pass, real Chromium DOM with simulated Chrome tab and storage API, simulated CDN measurements. Covers shop tab filtering, overlapping virtual windows, partial count, rescan deduplication, detail acquisition, staging, gallery and description view, deletion, and navigation.
- `python tests/manual-dashboard-browser.py`: pass (expect four nav tabs).
- Offline parser against user-supplied shop HTML: 22 unique cards, 0 invalid, profile total 208. User-supplied item m65600805197: $23 current / $28 original and reference, 918-character description, one photo. User-supplied gallery m86408244669: 7 unique URLs, 7 expected, ordered indexes 1–7, 1280px observed source URL candidates.

Limitations: true CDN original byte quality and dimensions, live AJAX scroll, actual extension IndexedDB transactions and Chrome tab injection in the user's Mimic session have not been verified. Browser environment denied local page navigation, so repository and tab API were mocked in the UI test. No Sold detail fixture. No change to actual Listing Queue or engine business logic. Existing version guards updated to v3.4.0.
