# Build log v2.2.1

- Based on last working Gallery Downloader v2.2.0.
- Moved download action before price: compact icon with accessible title and status color.
- Replaced per-item ZIP builder/download with per-image `chrome.downloads.download` into ID subfolders.
- Preserved validated image fetch, 1600->500 fallback, anti-sponsored logic, cache, 403/429 circuit breaker, IndexedDB persistence, Fetch Unlimited, filters.
- Corrected legacy ZIP status handling and UI version labels.
- Executed syntax/build/static tests; see BUILD_VALIDATION.md and BUILD_TEST_REPORT.log.
