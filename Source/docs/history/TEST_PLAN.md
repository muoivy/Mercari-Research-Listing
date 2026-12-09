# v2.2.1 Test Plan

1. Install unpacked in same directory as v2.2.0, reload, confirm old IndexedDB IDs/Sold stay intact.
2. Verify table header order Product | image-download icon | Price | Sources; no trailing gallery ZIP column.
3. Test single item with saved gallery URLs: gallery download uses cached URLs, does not fetch item HTML or open eBay item tab.
4. Confirm Chrome Downloads contains `eBay-Galleries/<ItemID>/01.jpg`, `02.jpg` etc.; no ZIP files produced.
5. Test album with more than one image, check image magic bytes, number/order, and 404 to 500 fallback (marks Partial).
6. Test missing images/sponsored images: no invented gallery; use Partial or error.
7. Test batch under same filter: multiple Item ID folders and progress without cross-mixing images.
8. Re-download same item: use overwrite rather than duplicated filenames (if same extension).
9. Test 403/429 safe stop, restart checkpoint; no direct retry while hold active.
10. Chrome downloads setting “Ask where to save each file” and multi-download permission can still trigger a browser confirmation.
11. Confirm no automatic task continues with dashboard closed; button actions user-triggered only.
