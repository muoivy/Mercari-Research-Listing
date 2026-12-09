# Bulk Research Engine v3.2.2

Update by overwriting the existing extension directory and clicking Reload at chrome://extensions. Do not remove the extension; local data belongs to its extension ID/browser profile. Verify the popup footer reads v3.2.2 and refresh the source page before testing.

Open https://www.amazon.com/dp/B079LMX8SR and select the intended product variant. GET PRODUCT should capture its current displayed main selling price, not a per-count amount, crossed-out price, other color/size, credit-card offer, or coupon. On the supplied screenshot the expected price is 11.88 USD. Actual Amazon prices may change; the reader does not hardcode this value. Download JSON to inspect the product record. Repeated captures update the existing record subject to the pre-existing gallery completeness guard.

This release only changes Amazon price reading and its regression tests. It retains v3.2.1 gallery behavior, shared JSON schema 1, eBay research, popup functions, and the existing dashboard/listing pipeline. No new permissions. Dashboard is still the existing bulk research UI; the manual-library dashboard is not part of this release.

See CHANGELOG_V322.md for test results and limitations.
