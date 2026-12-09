# Changelog v2.5.2
- Added one-click Clear All Queue beside queue count; no secondary confirmation.
- Added persistent Undo Clear, with merge-safe restore if users added new items.
- Serialized queue clear/restore through existing write chain, canceling any debounced card edit.
- Reset selected rows, pagination, active item, batch count display and card UI after clearing.
- Preserved published registry, eBay product DB, mapping, and logs.
- Disabled Clear/Undo during active processing.
- All v2.5.1 Mercari confirmation/dedupe behavior retained.
