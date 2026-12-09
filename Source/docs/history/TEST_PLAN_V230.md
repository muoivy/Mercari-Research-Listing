# v2.3.0 targeted test plan

## Static and compatibility checks
- [x] Manifest V3 parses and all JS modules pass `node --check`.
- [x] Original eBay scripts retained by file checksum (except dashboard.js/header and background.js integration points).
- [x] Gallery icon remains immediately before Price column; Queue column follows Price.
- [x] Filter table row/empty row colspan align with 13 headers.
- [x] Queue and mappings stored independently from eBay research IndexedDB.
- [x] Mercari has only `sell*` content scope and host permissions.
- [x] No automatic List or Publish button click.
- [x] Conservative eBay CDN image restrictions and byte signature checks.

## Test in Mimic (NOT yet performed here)
- [ ] Install as an update to the existing unpacked folder and confirm eBay product count unchanged.
- [ ] Add one real verified item via Filter & Rank, edit title/price, choose Poster mapping, save; dashboard reload should preserve queue.
- [ ] With *empty* Mercari `/sell/` and visible Ships from `64093`, prepare: PASS `SHIPS_FROM_PREFLIGHT_PASS` and 6 form fields.
- [ ] With empty Mercari `/sell/` but missing `[data-testid=ShipsFrom]`, expect exactly ONE `SHIPS_FROM_SAFE_RELOAD`, then either PASS or STOP.
- [ ] With unsaved form and missing Ships from, expect `SHIPS_FROM_RELOAD_SKIPPED_UNSAVED`, and **no reload**.
- [ ] With ZIP other than `64093`, expect `SHIPS_FROM_ZIP_MISMATCH` and no form changes.
- [ ] With 3 already-uploaded images and blank metadata, confirm photo-first and prepare; verify 3 images remain without duplicates.
- [ ] With 3 cached verified eBay gallery images, explicitly confirm rights and prepare; verify 3 stable previews.
- [ ] With no verified cached images, expect local Photo Panel instead of guessed image URLs.
- [ ] Save Draft only after manual confirmation, reopen Draft, inspect exact Title, Price, Category, Condition and 3 photos; export JSON log.
- [ ] Prepare the next item too soon: cooldown should stop until 25–40 seconds elapse.
- [ ] Try 403/429 from eBay CDN: stop without retrying/bypassing challenge.

## Debugging
Export the JSON Mercari log after each failed step. `DRAFT_REOPEN_PARTIAL` does not prove a successful save; `DRAFT_REOPEN_MISMATCH` requires review. Do not share login tokens or private account identifiers.
