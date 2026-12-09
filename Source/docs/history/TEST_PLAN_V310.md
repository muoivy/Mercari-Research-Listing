# Live test plan - v3.1.0

1. Back up your unpacked extension folder, JSON database, Queue and Published Registry.
2. Copy v3.1.0 files into the SAME existing unpacked folder and reload extension; confirm IndexedDB and existing Queue still present.
3. Ensure T-Shirt template named EXACTLY `Tshirt` exists in Mercari. Select `tshirt` mapping and set actual shipping weight in ounces, ZIP, carrier, Shoebox, Condition, Brand according to actual goods.
4. Queue one authorized shirt with an actual size. Set Size Group Regular and Size XL (46-48), or Tall XL, and confirm card displays the intended choice.
5. Run a draft. Inspect Mercari Size displayed as expected. Export Mercari JSON Log after the first live authorized sample.
6. Test one published listing from an authorized product. Verify Confirmation ID, Published Registry and no duplicate submission on restart.
7. Run 2-3 shirt items including different Size groups and one Poster, test pause/resume and no mixed-profile Bulk Size mistake.
8. If unsupported Category/Color/Material/Style appears, stop that item and capture new DOM without guessing selector. Do not run large batches until successful live evidence.
