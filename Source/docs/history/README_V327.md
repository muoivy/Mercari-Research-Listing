# Bulk Research Engine v3.2.7 — Manual Product Library

This release builds on v3.2.6. Copy the contents over the existing unpacked extension directory and reload in chrome://extensions. Do not remove the extension or change its directory if you want to retain local data.

## Daily use

1. On an Amazon US or eBay US detail page, open the extension popup and click GET PRODUCT.
2. Open Bulk Dashboard, then select **Manual Research**.
3. The library reads `chrome.storage.local.manual_research_products` (schemaVersion 1). It updates automatically when the key changes. No local-file import is needed.
4. Search Title/ID, filter source and USD price, sort, paginate (25/50/100 items), and open the image gallery. Select rows or all filtered items and optionally export selected or all records to JSON.
5. Existing eBay Bulk Research and Mercari Listing remain available in their own tabs. Their original modules are not restarted when switching tabs.

The new library is read-only with respect to the internal product data. It does not merge Manual products into eBay IndexedDB or into Mercari Listing Queue. Manual-to-Queue support is a separate integration step, not implemented in this release. Existing Bulk-to-Queue behavior remains unchanged.

## Important correction from v3.2.6

The injected reader version previously remained 3.2.5 while manifest.json was 3.2.6. Amazon capture checks version equality. Both now use 3.2.7. The strict `data-old-hires` Gallery logic and price extraction are otherwise unchanged. The removed diagnostic UI/storage from v3.2.6 stays removed. Old diagnostic keys are removed on popup stats, capture or export.

No new extension permissions. Product links and images are limited to recognized marketplace/CDN URLs for display. The library reports invalid data without rewriting it. JSON backups are optional; removing the extension can delete the underlying storage. Source prices are not Mercari listing prices.

## Validation

55/55 Node.js tests and 10/10 Chromium offline test suites passed (including the new library suite, original bulk title editor and image fit, capture/price/gallery, popup/JSON, and strict CSP). Browser tests use fixtures and mocked Chrome extension APIs where applicable; live site/account behavior has not been verified.
