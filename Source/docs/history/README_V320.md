# v3.2.0 — Manual Product Capture (phase 1)

This release adds manual capture only. The Dashboard, eBay bulk research, and Mercari listing engine are intentionally unchanged, including the old version text in the Dashboard header. There is no Manual Library or Amazon-to-Mercari listing integration yet.

## Installation and use

1. Complete or safely stop existing listing batches. Back up existing data where possible.
2. Extract this archive. Copy its contents into the existing v3.1.7 unpacked extension folder. Do not remove the old extension or load the new folder separately. Reload at chrome://extensions.
3. Open an individual Amazon US (`/dp/`, `/gp/product/`, `/gp/aw/d/`) or eBay US (`/itm/`) product page. Wait for the current offer and image gallery to load. Select the intended product variation manually.
4. Open the extension toolbar popup and click GET PRODUCT. Check title, displayed current USD price and number of images. A partial gallery is flagged in the popup.
5. Capture further products. Download JSON exports all captured Amazon and eBay products to one JSON file. Captures are persisted inside Chrome storage; no local file is required as input.

## Data and scope

`chrome.storage.local` key: `manual_research_products`. Shape: `{ "schemaVersion": 1, "products": [...] }`. Each item contains source, id, url, title, price (number, USD), currency, images (ordered HTTPS URL strings), capturedAt. Image bytes are NOT downloaded; original URLs are saved for inspection. Same source + ID updates the previous entry; eBay variants under the same item ID are not separate entries. A failed capture does not erase old data. If a partial recapture has fewer images than a previously stored gallery, the previous record is retained and a message is displayed. No change to the existing eBay database or queue.

Amazon: current central offer, including displayed Prime-only deal when selected; ignore percent discounts, struck prices, price history, unit price, converted prices. If conflicting or missing current USD prices, stop without saving. Prefer observed high-resolution URLs and exclude video. Legacy layouts may return a flagged partial gallery. Maximum Amazon images: 40; eBay retains its existing 24-image cap. Image URL format and identity are validated, but image availability/bytes are not verified by network. Product title is not shortened to Mercari's 80-character limit.

Permissions: adds only `activeTab`; Amazon reading is user-triggered via Chrome toolbar popup, not automatic site-wide access. No new persistent host access, API, or network requests by this feature. Existing eBay image parser is reused. `background.js` adds one isolated service worker import. No inline scripts or eval. The JSON export uses Chrome Downloads. Export backup before removing the extension; Chrome storage is profile-local.

## Testing

- `node --test tests/*.test.cjs` (42 existing + 5 new tests).
- `python tests/manual-capture-browser.py` (7 groups; Chromium actual DOM, sanitized snippets from supplied Amazon HTML and synthetic eBay/edge cases).
- `python tests/manual-popup-browser.py` (2 groups; Chromium popup DOM with mocked Chrome messaging/storage/downloads, checks actual JSON Blob).
- Existing inert HTML and bulk title Chromium regressions.
- Actual toolbar permission grant, live Amazon/eBay layouts beyond the supplied snippets, image CDN reachability, and real Chrome download completion have not been tested on the user's browser. The new capture workflow is not connected to Mercari listing yet.
