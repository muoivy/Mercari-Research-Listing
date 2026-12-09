# v3.2.3 - Amazon Lazy Gallery Slot Fix

- Fix Amazon photo slot reading: inspect IMG and lazy DIV (or other elements) carrying explicit image attributes, not only IMG tags. Keep the existing URL validation, rendition preference, order, image ID deduplication, and video exclusions. Support data-a-image-source as another observed image source. Prefer a matching primary-view content ID when a slot contains multiple candidates.
- Locate the main desktop media gallery inside the known wrappers or, when appropriate, as a standalone .desktop-media-mainView list. Prefer the root containing landingImage and avoid merging ambiguous roots.
- Read the actual image URLs from the supplied HTML; no click on thumbnails, extra network request, or fabricated URLs.
- Add sanitized gallery fixtures for the user's Amazon Basics picture frame and Bush's Original Baked Beans. Preserve real IMG/DIV element types, attributes and URL values; remove inline handlers, script and telemetry attributes for offline tests.
- Preserve the existing Amazon price and title reader, capture service, JSON schema 1, eBay modules, Dashboard, Mercari listing and Image Fit. Only update manifest/popup version and documentation in addition to the Amazon image reader and new tests. No permission changes.

## Validation
- Reproduced the old reader returning only 2 of 5 frame URLs in the wrapped gallery.
- New reader returns all 5 exact frame URLs and all 7 exact beans URLs in gallery order, for wrapped and standalone gallery layouts, including when only the cover is an IMG. Also tested dynamic-image-only DIV, data-a-image-source, video/unrelated exclusion and competing gallery roots.
- Node.js: 49/49 tests passed. All 8 offline Chromium test scripts passed (including the 8 new lazy-slot cases).
- The new fixtures exercise the real supplied gallery markup, not a live Amazon session; title/price in the test harness are synthetic or supplied screenshot values. The beans ASIN was not supplied and is synthetic in the test only. CDN availability and variants on a live page are not verified.
