# eBay Bulk Research Engine v2.4.0 — Product Cards, Bulk Editor, Sequential Listing

## Update to preserve your database

1. Export your eBay database JSON and Mercari JSON logs from v2.3.0 first.
2. Unzip this package. For an extension installed by **Load unpacked**, copy the new files **into the same existing extension source folder** and use Chrome `chrome://extensions` > Reload. Preserve the original extension ID/profile. Alternatively, update using Load unpacked pointing to the SAME folder. Do not uninstall the current extension before backup.
3. In Multilogin Mimic, use the profile already authenticated at Mercari. Open/reload the eBay Research dashboard.
4. This build keeps DB name `erfb_bulk_research_v2` and queue storage key `erfb_mercari_queue_v1` unchanged.

## New visual Product Cards

- Open section **05** of the dashboard. `+ Queue` from eBay results adds product cards.
- Each card has an eBay thumbnail, eBay item link, editable Mercari Title, USD Price, Niche Mapping, Photo Mode, state, and queue order buttons.
- Changes made inside cards are saved in `chrome.storage.local`; the large single-item Product Editor remains available using **Edit chi tiết**.
- Cards are paginated at 36 per page so a very large queue remains workable. **Chọn tất cả** selects all queue records across all pages.
- Thumbnails use verified eBay CDN URLs only. When a product lacks a thumbnail the UI shows **Chưa có ảnh** rather than inventing one.

## Bulk Editor

1. Check selected products or **Chọn tất cả**.
2. Choose Mapping, Cover/All, fixed Price or price percentage, Title prefix/suffix, or Title find-and-replace; blank means unchanged.
3. Click **Áp dụng cho các thẻ đã chọn** and confirm. The operation validates all proposed Title/Price values BEFORE saving any changes; a bad record aborts the entire bulk edit.

## Sequential Listing Runner

1. First validate one test item and your listing account settings, especially Mercari's **Ships from** ZIP.
2. Select the cards to process. The selection follows current queue ordering; use up/down buttons to reorder before starting.
3. Set mode **Save Draft tuần tự** or **PUBLISH LIVE — Đăng bán thật**. Default is Draft.
4. Set max items per run (default 5; enter `0` for all selected) and minimum delay between items (default 45 seconds, minimum 25 seconds). Delays are bounded variability for website stability and load distribution, NOT anti-bot evasion.
5. Explicitly confirm you own/are licensed to use all selected content/images and that the displayed price, condition, and parcel weight are accurate.
6. Click **Bắt đầu lượt đã chọn**. For LIVE, respond to a second confirmation dialog, then type exactly `PUBLISH N` where N is the number of selected items in this run.
7. Keep the Dashboard OPEN during the run. Use **Dừng sau bước hiện tại** to stop before the next item. Do not edit cards while batch is running.
8. Export **Mercari JSON Log** and inspect statuses. Browser navigation/page evidence does NOT replace checking your Mercari seller inventory.

### Pipeline (one item at a time)

- Open a dedicated new Mercari /sell tab in the same Mimic profile.
- Wait for hydrated form and exact `ShipsFrom` ZIP; if missing and blank, try ONE reload, otherwise stop. Never auto-change an address.
- Require an existing `galleryImages` array with verified eBay CDN links in IndexedDB. Import bytes into memory, then upload via native Mercari file input. No local Downloads folder is needed.
- Apply chosen Mercari template, Title, No Brand, Condition New, Shipping (weight, shoebox, carrier), Price and image gallery; verify UI results.
- Before LIVE publish, independently compare Title, Template, Brand, Condition, shipping, Price, ZIP and EXACT expected thumbnail count against the live form.
- After explicit LIVE permission, click the native `List` button ONCE. Never retry a potentially irreversible click. Only proceed to the next card when a new Mercari item URL matching `/us/item/m...` or `/item/m...` appears in the SAME tab.
- If Mercari uses a different success URL, asks for another dialog, rate limits, or doesn't navigate, the batch HALTS and marks `publish-unverified`. Inspect seller inventory and export logs. Do not click List a second time until the outcome is established.
- Draft mode waits for navigation to `/mypage/listings/draft/...` or `/sell/draft/...`; this is navigation evidence, not a proof that all data persisted on the server.
- For LIVE, v2.4.0 restricts automated prepublish validation to mappings using **No Brand** and **Condition New**. Brand-specific or used-condition items need additional verified mappings before LIVE support is added.

## Shared image cache

After updating to v2.4.0, the Gallery Downloader now writes verified discovered URLs back to `products[].galleryImages` in IndexedDB. This allows **Download eBay images** and **Prepare/Publish Mercari** to reuse the same gallery.
If you previously downloaded an item with an older version but its `galleryImages` is absent, rerun gallery discovery (or Fetch Item) once to populate it. Do not assume existing files in the Downloads folder are readable by the extension.

## Important limitations

- **LIVE PUBLISH is experimental and has not been verified end-to-end on the user's authenticated Mercari Mimic session.** Test a SINGLE low-risk listing and confirm actual seller inventory first. The next item proceeds only when the UI navigates to a recognized item URL; this is not a platform server-side API guarantee.
- A successful thumbnail upload only proves UI rendering, not durable publication of all images. Validate listing after publishing.
- Browser/Chrome/Multilogin permissions, account eligibility, marketplace rules, seller policies, product authenticity, intellectual property and shipping accuracy remain your responsibility.
- No private APIs, challenge bypass, cookie harvesting, account impersonation, stealth automation or hidden anti-bot avoidance are used.
- The dashboard must remain open; if closed, processing does not silently resume on reopening. Last batch state and per-item JSON logs are retained.

## Debug log

- **Export Mercari JSON Log** includes `BATCH_STARTED`, `BATCH_ITEM_START`, `BATCH_PUBLISH_PREFLIGHT`, `PUBLISH_BUTTON_CLICK_SENT`, `BATCH_PUBLISH_URL_OBSERVED`, `BATCH_ITEM_COMPLETE`, `BATCH_ITEM_FAILED`, `BATCH_HALTED`.
- Also exports queue summary (item IDs, statuses, price, Title length, mapping, photo mode, last error) and last batch checkpoint. No raw product Titles, image files, passwords, cookies or tokens are deliberately recorded.
- For diagnosis, note the exact item ID and whether Mercari redirected to an item page or asked for an extra confirmation.
