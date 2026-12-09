# v3.1.2 validation

- `node --check` across all JavaScript: PASS.
- `node --test tests/*.test.cjs`: 12 test groups PASS (including 13 Persistent Runner scenario assertions).
- Actual `stepDynamicSize()` function tested in DOM mock with Regular XL, Tall XL, pointerdown fallback, no-Size category, and missing exact Size (fail closed).
- 403 skip / 429 throttling regression PASS.
- 58-entry manual DOM trace analyzed; it validates Size selection but not a real completed Listing.
- Not tested live inside user's Mimic/Mercari account.
