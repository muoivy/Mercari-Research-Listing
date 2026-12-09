# Size behavior observed in user manual Mercari log (2026-11-11)

- Source: manual browser DOM recorder on `/sell/`, 58 entries.
- Input absent until `TemplateDialogUseButton` clicked at 06:58:58.551Z; at 06:58:58.607Z Size existed and was empty.
- Brand (`No brand / Not sure`) and Condition (`ConditionNew`) were selected before Size.
- At 06:59:08.429Z pointerdown on `input[data-testid="Size"]`, followed by click at 06:59:08.520Z. A listbox opened with 21 size options.
- At 06:59:10.798Z pointerdown on `li[data-testid="Size-option"][aria-label="Regular XL (46-48)"]`, click at 06:59:10.888Z.
- At 06:59:10.951Z the listbox was closed and input.value became `XL (46-48)`; at 06:59:12.171Z still same.
- Subsequent Shipping steps did not reset Size; final snapshot at 07:01:39.933Z retained `XL (46-48)`.
- Real page ShipsFrom ZIP was 60636; built-in mapping default is 64093. ZIP mismatch intentionally stops the tool before Size. Configure actual ZIP in Niche Profile Manager; do NOT change address just to pass preflight.
- Final page was `/sell/`, confirmation was false, and no ListButton click appears. This file does NOT prove the listing was published.
- Extension's exact old failure cannot be proven from a manual recorder; its own diagnostic JSON is required to distinguish ZIP mismatch, template selection and Size input failure.
