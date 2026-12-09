# v3.2.5 - Strict Amazon main-view gallery

- Amazon manual capture now reads only `data-old-hires` attributes on or inside direct photo `li` elements of `ul.desktop-media-mainView`.
- Reads both lazy DIVs and IMGs, preserving order and the original observed URLs. Excludes video slots, duplicate image IDs and untrusted URLs.
- Removed thumbnail, embedded script, dynamic-image, src/srcset and standalone landingImage fallbacks. If the main gallery or valid attributes are missing, capture fails explicitly; partial photo slots are reported. A genuine single-photo list is allowed.
- Where duplicate gallery roots exist, selects one compatible current list, never merges unrelated galleries. Ambiguous roots are rejected.
- Existing 40-image limit, JSON schema, overwrite protection, version checks and diagnostics retained. Previous records are not modified unless recaptured successfully.
- Unchanged: eBay capture, Amazon title/price, capture service, popup behavior (apart from version label), Dashboard, bulk Research, Mercari listing and image-fit code. No permissions added.

Validation: 50/50 Node tests; six targeted Chromium suites passed (strict gallery, actual lazy slots, manual capture, price, manual gallery flow and popup). The end-to-end flow uses simulated Chrome APIs, not a live Amazon browser session. Tests for obsolete fallback behavior were replaced by assertions that the fallbacks are excluded. No live CDN verification.
