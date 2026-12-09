# Bulk Research Engine v3.2.8

Update in place: finish/stop existing batches, back up important data, extract and overwrite the current unpacked extension folder, Reload from chrome://extensions, refresh Dashboard and marketplace tabs. Do not remove the old extension. Amazon CDN permissions are now included to support approved Amazon gallery image transfer.

Manual Research: `+ Queue` adds one captured product to the existing Mercari Listing Queue. Select multiple products and click `+ Queue đã chọn` for bulk insertion. Confirm only when you own the items and have rights to use the selected photos. The queue starts with the source price and current Mapping, so review title (1–80 characters), price, category, brand, condition, shipping and photos before using Draft/Publish. The action does not automatically start a listing batch. Previously queued/published IDs are not overwritten.

`Xóa` and `Xóa đã chọn` delete only Manual Library records after confirmation. The independent Queue snapshot and listing history remain. You may capture an item again. Library and Listing counts update automatically. eBay variants remain one record per Item ID; recapture updates the record instead of creating additional variant listings.

See CHANGELOG_V328.md for details and test limitations. No live Mercari listing was created during testing.
