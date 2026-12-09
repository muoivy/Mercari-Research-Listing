# Bulk Research Engine v3.2.1 - Amazon Gallery Reader

Install over the same unpacked v3.2.0 directory, then Reload in chrome://extensions. Do not remove the existing extension. Complete or safely stop any listing batch before updating.

## Retest the reported product

1. Open https://www.amazon.com/dp/B0BVGSJKPX and wait for the selected 12 x 18 product gallery to load.
2. Click the extension popup, then GET PRODUCT. A successful recapture updates the existing Amazon record, preserving the other eBay/Amazon records. Check the displayed image count and any warning.
3. Download JSON and inspect `products[].images` for ASIN `B0BVGSJKPX`. Title and current price rules are unchanged; the supplied snapshot was $22.99, not a guarantee of current price.
4. If fewer photos remain or there is a partial-gallery warning, open the product image gallery in Amazon and allow it to load, close the image viewer, and capture again. If still incomplete, save the actual `#altImages` and `#imageBlock` HTML (strip private session/account fields) for diagnosis. No browser access or CAPTCHA bypass is performed.

## Implementation

`manual-research/product-reader.js` merges scoped current gallery slots, thumbnails and corroborated `colorImages.initial` data. Cover first; deduplicate Amazon image IDs across CDN paths/renditions; prefer observed hi-res URLs. No invented URL, additional network request, automated hover/click, eval, or page script execution. Thumbnails can be returned when no higher-quality observed URL exists, with a warning. Hidden overflow images can only be retrieved if available in DOM or matching embedded data. Limit 40 photos as before.

`manual-research/capture-service.js`: a smaller Amazon recapture is rejected rather than replacing a larger saved gallery, even if no warning was detected. A genuine later reduction in the source gallery therefore also requires separate handling in a future library manager. eBay behavior and shared `manual_research_products` schemaVersion 1 remain unchanged. JSON stores URLs, not image bytes. Existing research database, listing queue, and Published Registry are untouched.

## Validation

- `node --test tests/*.test.cjs`: 49/49 passed (47 baseline + 2 new recapture tests).
- `python tests/amazon-gallery-browser.py`: 9 groups passed, including synthetic reproduction of the one-image/2+ overflow case, conflicting variants, lazy thumbnails, order, high-res preference and cap.
- `python tests/manual-capture-browser.py`: 7 groups passed, including supplied wallet gallery and both supplied Amazon price fixtures.
- `python tests/manual-popup-browser.py`: 2 groups passed.
- Existing `inert-html-browser.py`, `bulk-title-browser.py`, `photo-fit-browser.py`: all 12 groups passed.
- All JS/CJS syntax checks passed. Actual B0BVGSJKPX gallery HTML and the user's live browser were not available; complete capture on this exact live product and image CDN availability remain to be verified. Dashboard integration is still intentionally not implemented.
