# v3.1.5

- Added square-fit photo preprocessing at the shared Mercari upload boundary. White padding, uniform scaling, no crop; existing square files unchanged.
- Added image dimension diagnostics and fail-closed preparation before DataTransfer.
- Local Photo Panel preview uses contain instead of cover.
- Synced version checks and Dashboard/Popup labels. No storage or permission changes.
- Added offline Chromium photo pipeline regression tests; preserved existing tests and listing logic.
