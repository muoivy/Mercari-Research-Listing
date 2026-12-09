# v3.3.8 validation

Baseline: v3.3.7 release ZIP.

- Node.js: 70/70 tests passed (66 existing + 4 export tests).
- Chromium targeted: listing-export-browser.py, manual-queue-browser.py and bulk-title-browser.py passed.
- Export integration opened the actual downloaded workbook with openpyxl and verified ZIP CRC, exact 4 headers, successful row filtering across pages, 4 embedded JPEG images for 5 completed rows (one simulated CDN failure), image anchors, original variation hyperlink, USD numeric cells, formula-like title as literal text, frozen header, filter and unchanged storage.
- Offline tests used simulated Chrome storage/CDN bytes. Real Chrome/Mimic, live CDN retrieval, and Microsoft Excel desktop were not directly tested. Other browser suites were not rerun.
- No change to manifest permissions, database schema, shipping behavior or persistent runner logic beyond version guards.
