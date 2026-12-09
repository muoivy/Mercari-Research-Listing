# v2.3.0 — eBay/Mercari integration

- Retains eBay Collect / Fetch Metrics (including infinite scope) / Gallery Folder Downloader / Filter & Rank, and existing IndexedDB schema.
- New user-initiated Mercari Listing Queue, per-item editor, and named Niche Mapping with Poster preset.
- Mercari template-first 6-step autofill using tested DOM selectors; data-driven Ships from ZIP check (`64093` default) and one bounded reload only on empty forms.
- Existing-photo-first consent option; verifies thumbnails before proceeding.
- Optional 1–12 image transfer from verified eBay gallery URL cache via restricted CDN background fetch, strict byte checks, and Mercari DataTransfer upload; All/Cover modes.
- Variable UI-settling pauses and manual per-listing cooldown, no unattended batch posting.
- Export structured JSON diagnostics, save-draft manual action, and delayed-hydration draft verification.
- No automatic publish / no protected flow bypass.
