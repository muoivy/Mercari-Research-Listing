# v3.2.12 - Amazon Script Gallery Reader

- Based on v3.2.11. Prefer the JSON literal in the ImageBlockATF registration's colorImages.initial array. No eval, execution of the Amazon script, generated image URLs or new permissions.
- Preserve the order of the array, including LEFT and out-of-order PT labels. Deduplicate image identities and exclude thumbnail/video/360 URLs.
- Validate the explicit ASIN when present and corroborate with current gallery/thumbnail identity when available; reject conflicting registrations. Fall back to the existing DOM and thumbnail hydration reader when script data cannot be validated.
- When hiRes is unavailable, prefer a verified matching DOM data-old-hires URL, then the largest declared main rendition, then the declared large URL. Warn for main/large fallbacks; do not claim an SL1500 image. Preserve Amazon pack-count overlays.
- No changes to product storage keys, JSON schema, eBay logic, dashboard functions, listing logic or permissions. Version checks and display strings are synchronized.

## Validation
- Node.js regression: 56/56 passed.
- Chromium: 13 suites completed successfully, including the new script reader and simulated Popup-to-JSON integration. The photo-fit suite printed all four PASS messages, but the parallel command timed out during/after teardown; its process exit was not confirmed.
- Script fixture B071W27L6J is the exact supplied HTML. Other fixtures reconstruct the relevant data fields from the user's examples. No live Amazon/Mercari requests or actual account tests. URL pixel dimensions/download availability are not independently verified.
