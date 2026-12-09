# eBay Bulk Research + Mercari Listing Queue v2.5.0

## Update (do not lose your existing database)

1. **Backup**: Export your eBay database JSON and Mercari logs from the current build.
2. If you originally installed via **Load unpacked**, unzip v2.5.0 and copy its files **into the same existing extension source folder** (preserve the extension ID and its IndexedDB/storage). Go to chrome://extensions and click **Reload**, then reload the dashboard.
3. Confirm the original eBay Collect, Fetch, Filter & Rank and Gallery Downloader modules still show up.

## Improvements

- Removed the old **Product Editor · Một listing đang chọn** panel. All edits are in each photo card: Title, Price, Mapping and Photos mode. Cards also have **Prepare**, **Ảnh local**, **Save Draft**, **Verify Draft** actions.
- Mapping Manager is full-width with legible four toggles: No Brand, Condition New, Fits in shoebox, Template Overwrite.
- **Bulk edit price fix**: simply enter a new price (e.g. 28) and click **Áp dụng cho thẻ đã chọn** or **Áp dụng toàn bộ Queue**. Entering an amount auto-selects **fixed USD** if the mode is blank. Percentage mode remains supported and explicit. Changes are validated atomically, saved to chrome.storage.local and visible immediately on card prices. No extra confirmation dialog.
- Bulk supports Mapping, All/Cover, price, % change, Title prefix/suffix and find-replace. Title must stay <=80 characters; price $1–$2,000.
- Select cards with checkboxes or **Chọn tất cả**, set Draft or PUBLISH LIVE mode and click the dynamically labelled batch button. **No confirm/prompt/typed confirmation dialogs**. The first click performs the chosen operation.
- **PUBLISH LIVE IS A REAL, IRREVERSIBLE ACCOUNT ACTION**. Before running, review selected cards, prices, title, rights, ZIP, condition, shipping weight and images. Use Draft mode for validation. Platform rules and copyrights still apply.
- Runtime safety remains automatic (not a manual confirmation): exact ShipsFrom ZIP and form load, no data mixing, exact title/price/category/brand/condition/shipping, valid image count, no duplicate click retry, and stop on uncertain publish result. Inter-item gap minimum 25s; do not interpret randomized pacing as avoiding platform anti-bot checks.
- The batch runs while the Dashboard is open; no automatic background resumption after the Dashboard closes.

## Quick test

1. From eBay results, add 3 items to Queue, ensure gallery URLs present.
2. Enter **29** in bulk price, no need to select price mode. Select 2 cards, click **Áp dụng cho thẻ đã chọn**. Those two should now show `$29.00`, third unchanged.
3. Enter **31**, click **Áp dụng toàn bộ Queue**. All three cards should show `$31.00` without asking a confirmation.
4. Edit a single card's Title/Price and verify it saves after a reload.
5. For publishing, first try Draft one item and inspect the result. PUBLISH LIVE should be used only for accurate, authorized products you intend to publish.
6. Click **Export Mercari JSON Log** after any failure and send the file plus the exact card Item ID for analysis.

## Known constraints

- Mercari navigation and success URL must be tested in the user's own logged-in Mimic browser. An observed listing URL is evidence of navigation, not proof of durable server-side listing integrity.
- eBay photo URL import requires verified `galleryImages` in IndexedDB; files downloaded previously to Downloads are not a substitute. The extension stops on missing/unreadable gallery, it does not invent images.
- The existing queue and mapping storage keys remain `erfb_mercari_queue_v1`, `erfb_mercari_mappings_v1`; existing eBay IndexedDB name is preserved.
