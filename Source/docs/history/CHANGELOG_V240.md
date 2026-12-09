# v2.4.0 — Inline Product Cards + Bulk Edit + Opt-in Sequential LIVE

- New photo-backed Listing Queue cards (36 per UI page) with inline editing of Title, Price, Mapping and Photo Mode, plus reorder and remove controls.
- Card thumbnails come from known eBay CDN images; data maintained in existing Mercari Queue storage key for in-place updates.
- Multi-select across pages, bulk Mapping/Photo mode/Price fixed and percentage/Title prefix, suffix and find-replace, validation before writing.
- Sequential runner for Draft or explicit opt-in LIVE (0 = all selected, 5 default), dedicated Mercari tab, bounded inter-item delays and stop control.
- Before an irreversible List click, checks exact account ShipsFrom ZIP, Template, Title, No Brand, Condition New, Shipping, Price and exact thumbnail counts. Fails closed.
- LIVE requires double confirmation including `PUBLISH N`; never retries a publish click. Item success is only claimed when a matching Mercari product-page URL is observed.
- Draft mode observes draft-page navigation; does not claim server persistence by URL alone.
- Failure/unknown outcome stops the entire run; per-item result and last batch checkpoint persist in local storage and exportable JSON logs.
- Gallery Downloader now caches verified discovered URLs in `galleryImages` for direct Mercari upload without reading local Downloads folders.
- Existing eBay Collect/Fetch/Filter/Rank and gallery downloader preserved.

## QA
- All 10 shipped JavaScript files parsed successfully using Node VM.
- Static validation: manifest v3, version 2.4.0, UI ID bindings, shared gallery URL persistence.
- Mock Mercari content script tests: publish refused on blank form and without explicit consent; positive populated form was allowed exactly one List click; second attempt rejected.
- NOT YET tested with a live authenticated Mercari session, multi-page large queue, or actual publishing. Require in-profile test logs.
