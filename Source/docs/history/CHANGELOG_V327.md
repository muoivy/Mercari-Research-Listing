# v3.2.7 — Manual Product Library

- Add independent dashboard navigation: Bulk Research, Manual Research, Mercari Listing.
- Read the same existing `manual_research_products` storage key, with automatic storage-change synchronization, no schema migration or product writes.
- Add product table, counts, title/ID search, source and price filters, sorting, gallery viewer, pagination, selection and JSON export.
- Retain the legacy research and listing sections and their handlers; clarify Bulk Queue button labels and mirror existing Queue count in navigation.
- Fix reader/manifest version mismatch left by v3.2.6. No change to Amazon/eBay extraction rules or the removed popup diagnostics.
- Update test harnesses for the removed diagnostic storage and the new view navigation; add library and version consistency tests.
- Manual-to-Listing Queue integration intentionally not included; no new permissions or change to legacy storage keys.
