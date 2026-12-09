# Targeted v2.5.1 tests in the same Mimic browser profile

1. Back up your previous v2.5.0 extension directory and export Mercari/eBay logs.
2. Update the original extension folder in place; Chrome `chrome://extensions` > Reload.
3. Open Dashboard Listing Queue. Look for eBay Item ID `377627124704` and verify the badge `Đã đăng ✓` and its Mercari live link `m79013627359` (provided the previous Queue still contains the original failure string).
4. Select this already-posted item plus a **different** unpublished test item. Publish LIVE. Expect `BATCH_DUPLICATES_SKIPPED` for the first and action only on the second. Do not click List again on the previously posted item.
5. On a new successful post, expect `BATCH_PUBLISH_CONFIRMED`, containing matching Mercari ID and canonical live URL, followed by inter-item gap then `BATCH_NEXT_CREATE_FORM`.
6. Export Mercari JSON Log and check the independent `publishedRegistry.entries` object remains intact when a Queue card is removed (do not delete full extension storage).
7. If a publish attempt stays unresolved, expect the registry `pending` and the item to be skipped on a later batch; do not force a new publication without manually checking the Seller inventory.

The test build did not interact with a live Mercari account. Do not run a large live batch before confirming a small batch works.
