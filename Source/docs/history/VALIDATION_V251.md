# v2.5.1 validation

- `node --check`: listing.js / mercari-content.js / mercari-background.js and all JS — PASS
- Manifest JSON parse, MV3, version 2.5.1 — PASS
- Canonical Mercari confirmation URL `.../sell/confirmation/m79013627359/` recognized — PASS
- Derive `/us/item/m79013627359/` canonical live URL — PASS
- Reject unsupported hosts and malformed paths — PASS
- Previously failed v2.5.0 error text recovery parser — PASS
- Background registry: first reservation passes, second reservation for same eBay ID blocked — PASS
- Background registry: confirmation saves eBay→Mercari mapping — PASS
- Background registry: cross-batch repeated source ID blocked — PASS
- Background registry: concurrent double reserve yields exactly one success — PASS
- Pre-click command refused: release permits a new explicit run — PASS
- Simulated sequential waiter returns confirmation result instead of 40s timeout — PASS
- DOM-based `Listing completed` and `LiveListingLink` diagnostic implemented — PASS by static check; not a live Mercari DOM test
- No logged-in Mimic or actual Mercari List submission performed by this test — NOT TESTED
