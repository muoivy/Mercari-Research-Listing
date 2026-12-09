# v3.1.6 — Multi-Phrase Title Editor

Built directly from the released v3.1.5 ZIP. This release changes the Listing Queue bulk Title editor only (plus synchronized version markers). It does not include the previously discussed, unreleased gallery-recovery experiment. Image Fit 1:1, eBay research, gallery, listing runner, mappings and published registry retain their v3.1.5 behavior. No new permissions or storage migrations.

## Usage
- In **Tìm trong Title**, enter one or more literal words/phrases separated by commas or newlines.
- Leave **Thay bằng** blank to remove every listed phrase; one replacement applies to all phrases; multiple replacements pair by position and must equal the number of search phrases. An empty replacement slot (e.g. `Retro,,Print`) deletes its corresponding search phrase.
- Surround a phrase containing commas with double quotes, e.g. `"Black, White", Poster`. Use doubled quotes inside a quoted field. Surrounding whitespace is trimmed.
- Search is case-insensitive and matches literal substrings (not full-word boundaries); all matches in the original title are replaced in one pass. Longer overlapping phrases take priority at the same start position. Replacement text is not processed again. Deletion cleans up extra spaces and orphaned space-separated title separators.
- Example: find `FREE SHIPPING, Poster Style`, leave replacement blank. `Christmas Ornament - Harry Houdini Magician Poster Style - FREE SHIPPING` becomes `Christmas Ornament - Harry Houdini Magician`.
- Apply to checked cards or all Queue. The summary reports changed titles and matched occurrences. Invalid rule counts, conflicting duplicate rules, empty final titles or final titles over 80 characters reject the edit before applying changes to any selected row. Prefix/suffix, price, mapping, size and photo-mode edits can still be combined.
- These edits change the local Queue only; existing Mercari drafts/live listings are not automatically edited.

## Installation
Finish or safely stop any listing batch and resolve pending publish results. Extract and overwrite the existing unpacked directory, then use Reload in chrome://extensions and refresh Dashboard/Mercari. Do not Remove the extension or switch its directory if you want to retain local data.

## Validation
- `node --test tests/*.test.cjs`: 42 passed (32 regression + 10 new title tests).
- `python tests/bulk-title-browser.py`: four offline Chromium integration groups passed with real Dashboard DOM and mock Chrome storage.
- `python tests/photo-fit-browser.py`: all three existing offline Chromium image groups passed.
- No live Mercari/eBay actions performed.
