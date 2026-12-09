# v3.2.10 - Amazon gallery class compatibility

- Support `ul.a-unordered-list.a-nostyle.a-horizontal.list.maintain-height` even without `desktop-media-mainView`. Preserve the original selector as a compatible alternative.
- Apply the same selector to root discovery and ownership checks; accept extra classes and any class order.
- Exclude known thumbnail areas, videos and non-gallery sources. Continue to read only `data-old-hires` from direct photo slots. Preserve source order, exact URL, ID deduplication, 40-image cap and incomplete-gallery protection.
- Prefer the actual cover/product image region if multiple lists match; never combine incompatible galleries. Ambiguous lists fail closed.
- Synchronize version checks. Preserve all storage keys, schema, permissions, eBay research, queue and listing behavior.
- Validation: 56/56 Node tests; 12/12 Chromium browser suites. New tests exercise original HTML fixtures with the optional class removed, rearranged class tokens, extra classes and competing lists. Also test the Popup-to-JSON flow without the optional class. Tests are offline, not on live Amazon or Mercari.
