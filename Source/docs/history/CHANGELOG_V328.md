# v3.2.8 — Manual Library actions and eBay variant price

- Add per-row Queue/Delete and selected-product bulk Queue/Delete to Manual Research.
- Delete via the existing serialized Manual JSON writer; preserve Listing Queue, Bulk DB and Published Registry. Confirm destructive removal.
- Copy manual product identity and exact gallery URLs into the existing Listing Queue, use numeric eBay IDs and `amazon:ASIN` keys, preserve existing edited cards and confirmed/pending registry locks. Manual images are independent of subsequent Library deletion or recapture. Queue insertion does not start listing.
- Reuse existing Prepare, durable Auto Draft/Publish and Image Fit 1:1. Add narrowly scoped Amazon image CDN permissions and shared URL/identity validation. Respect the existing 12-photo listing limit and Cover Only / All Images.
- Read the current eBay primary USD price with `/ea`, `/each` or `each` suffixes. Exclude bulk-saving prices and reject ambiguous ranges. Retain explicit eBay variant query parameter when available; one record per eBay Item ID as before.
- Retain strict Amazon `desktop-media-mainView` / `data-old-hires` extraction, no thumbnails. No changes to Bulk Research collectors, parser, gallery, database or old storage keys.
- Offline validation: 56/56 Node test entries and 11/11 Chromium test scripts passed (including new dashboard integration and expanded manual gallery upload tests). Actual logged-in marketplace pages not exercised. eBay price case tested on a DOM fixture matching supplied screenshot, not the live product HTML.
