# v3.2.11 - Thumbnail-led Amazon Gallery hydration

- Use real product-photo thumbnail positions in `#altImages` as the expected gallery slots; thumbnails guide loading only and are never saved as product images.
- Match one-based `data-csa-c-posy`, zero-based `data-csa-c-posx`, and `itemNoN` when available. Sort unambiguous main-view photo slots by position. Conflicting mappings are not guessed.
- On GET PRODUCT, asynchronously hover missing thumbnail slots with ordinary DOM events, wait for the gallery to populate, and read exact `data-old-hires` URLs from the verified main-view list. When thumbnail positions are unavailable, hydrate actual photo entries and validate the count. If no supported thumbnail rail exists, retain the existing main-view reader.
- Exclude video, 360/template entries, hidden swatch previews, and thumbnail URLs. Preserve the original selected thumbnail where possible.
- Reject incomplete thumbnail-led captures after a bounded wait instead of writing partial data. Do not merge galleries across product/variant changes. If synthetic hover does not work, ask the user to hover missing images manually and retry. Existing gallery and JSON overwrite protections remain in place.
- Retain the 40-image limit, JSON schema and storage keys; no new permissions, no Amazon bulk scan, no persisted diagnostic UI. eBay and Mercari workflows unchanged except release-version constants.

Validation: 56 Node.js tests passed; 13 Chromium browser suites passed, including 7 thumbnail-hydration checks (reconstructed Kindle fixture, delayed hover simulation, async callback and JSON persistence with mocked Chrome APIs). Live Amazon hover behavior has not been verified; browser environment blocks navigation to live Amazon.
