# v3.2.6 — Remove Amazon image diagnostic row

- Removed the Amazon image diagnostic block from the popup UI.
- Stopped persisting `manual_research_last_diagnostic` in `chrome.storage.local`.
- Added cleanup to delete any legacy diagnostic key after capture, stats, or export.
- Product JSON schema and saved product records are unchanged.
