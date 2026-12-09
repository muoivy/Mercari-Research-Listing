# Validation report - Unified Multi-Niche v3.1.0

Date: 2026-11-11

## Tests run
- `node --check` all JS files: PASS.
- `node --test tests/*.test.cjs`: PASS; old eBay HTTP 403/429 behavior + 13/13 Persistent Runner mock cases + 3/3 Dynamic Field tests.
- UI Chromium simulation from local static content: PASS; 3 cards, 2 T-Shirts, 1 Poster, independent Regular XL vs Tall XL, bulk edit only two selected shirts, atomic rejection of bulk Size on mixed T-Shirt + Poster, Queue filters/search.
- Browser DOM probe simulation based on user-supplied `Mercari_TShirt_Size_Probe_1794371569883.json`: PASS; exact `aria-label` for Regular XL and Tall XL selected, input values verified; missing invalid option rejected.
- Existing v3.0.1 Published Registry and Confirmation logic retained; 100-item VM engine stress case passed. This is NOT a live Mercari benchmark.

## Data migration
- `erfb_mercari_queue_v1`, `erfb_mercari_mappings_v1`, and `erfb_mercari_publish_registry_v1` keys unchanged.
- T-Shirt profile added without overwriting saved Poster/custom mappings; existing queue items remain.
- T-Shirt default weight intentionally 0 until the user configures actual ounces; required Size is never inferred.

## Limitations
- Real Mercari dropdown/React behavior may differ despite matching user's DOM log; full end-to-end live publish in a Multilogin Mimic profile was NOT performed here.
- Only T-Shirt Size selector was directly observed in source log, not generic Apparel dropdowns or Color/Material/Style. New generic Mapping profiles do not magically support unknown required fields.
- Existing duplicate registry is eBay Item ID-based; multiple separate variants of the same original eBay item are not separately supported yet.
- Per-site access checks, CAPTCHA or service limits remain outside automatic recovery.
- Chrome MV3 service workers are not permanent processes; durable checkpoint/Alarm recovery is best effort while browser profile stays open.
- User must have rights to use listing photos and must verify Condition/Brand/Shipping details.
