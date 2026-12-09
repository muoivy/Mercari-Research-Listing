# v3.1.6 — Multi-Phrase Title Editor

- Replace the single find/replace input pair with aligned multiline controls, comma/newline-separated literal phrases and optional quoted commas.
- Support bulk removal, one shared replacement, positional replacements and empty replacement slots.
- Case-insensitive one-pass matching, longest overlapping phrase first at the same position, deletion cleanup and per-edit summary. Reject invalid lists and all invalid final titles before changing the targeted Queue.
- Preserve existing selected/all scope, prefix/suffix, pricing, mapping and photo-mode operations.
- Synchronized extension/content/runner version identifiers; retain v3.1.5 image processing and storage schema.
- Added Node unit and Chromium Dashboard integration tests. See README_V316.md.
