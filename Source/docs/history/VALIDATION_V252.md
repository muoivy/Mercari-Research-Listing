# Validation v2.5.2

- JavaScript syntax of all bundled `.js` files: PASS (Node `--check`).
- Manifest v3, version 2.5.2, HTML IDs unique: PASS.
- Chromium DOM with mocked Chrome extension APIs and fake eBay Queue: PASS.
  - One click clears three cards and resets selection + count; no confirmation dialog.
  - Queue data becomes empty in storage; published registry is byte-equivalent at object level.
  - Clear backup persists across simulated Dashboard reload.
  - Undo merges old three cards and one newly added card, without overwriting the new item.
  - No JavaScript page errors during test.
- eBay scraper/gallery, Mercari content script/background, published registry engine unchanged from v2.5.1.
- Real browser/profile and live Mercari listing: NOT TESTED. No new publish behavior in this patch.
