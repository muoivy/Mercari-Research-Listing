# v3.2.2 - Amazon Current Price Fix

- Amazon manual capture prioritizes the rendered selling-price digits in the central product price, then its offscreen text and accessibility label. Legacy explicit deal prices precede regular-price fallbacks; generic scoped prices and price-to-pay metadata are fallback evidence only.
- Exclude per-unit prices, struck prices, variants outside the main price area, credit-card/gift-card offers, coupon sections, price history and installments. Conflicting lower-priority evidence no longer blocks capture of an unambiguous primary price.
- Genuine conflicts within the primary rendered price tier, missing prices, and ranges without a selected price remain errors. No changes to the eBay reader, gallery processing, JSON storage, dashboard, listing queue, or Mercari runner.
- Update manifest and popup version to 3.2.2. No permission changes.

## Validation
- Node.js: 49/49 tests passed.
- Chromium: all 7 offline test scripts passed (36 printed test groups). The CSP script timed out during a combined run but passed on its standalone retry.
- The Amazon Basics B079LMX8SR case is a synthetic DOM regression based on the screenshot, not a captured HTML response. The result is $11.88 even when per-count, reference, alternate variant and promotional amounts differ.
- Original supplied Amazon discount and regular-price fixtures still return $8.49 and $49.00. No live Amazon/eBay/Mercari or Mimic session was exercised.
