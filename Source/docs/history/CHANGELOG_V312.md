# v3.1.2 - T-Shirt Size trace-based repair

- Based on user actual manual DOM trace (11 Nov 2026): after applying Tshirt template, Size appears; input `input[data-testid="Size"]`; listbox `#sellSizeId ul[role="listbox"][data-testid="itemSizeId"]`; option label `Regular XL (46-48)`; committed React input is `XL (46-48)` and remains through shipping.
- Strict wait for required Size on template hydration (15s).
- Normal DOM click first, with one conservative pointer/mouse-event fallback if React does not commit. Verify exact value after a settle period; fail before Publish if incorrect.
- Added `NICHE_SIZE_HYDRATED`, stronger `NICHE_SIZE_OPTIONS`, `NICHE_SIZE_POINTER_FALLBACK` and verified DOM diagnostics.
- Never infer missing sizes, never auto-change ShipsFrom ZIP or bypass authentication.
- Important: user's logged ShipsFrom ZIP 60636 differs from default profile ZIP 64093. Configure expectedShipsFrom explicitly to 60636 *only if that is the actual shipping origin*.
- Uploaded user trace ended at /sell/, without List event or Confirmation; does not prove completion of real publication.
