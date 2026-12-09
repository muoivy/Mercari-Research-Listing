# v3.1.5 — Mercari Image Fit 1:1

Direct patch of v3.1.4. Update the existing unpacked directory in place to retain its Chrome extension identity and local data. Stop/finish the running batch and resolve any pending publish before updating. Reload the extension and refresh Dashboard/Mercari tabs.

- All extension-managed uploads share the same preparation step immediately before DataTransfer: both remote eBay gallery and local Photo Panel, Cover Only and All Images.
- Non-square images: decode with EXIF orientation, center the entire image on a white 1600 x 1600 canvas, scale uniformly to fit, export JPEG at 0.94 quality. No cropping or stretching. Low-resolution images do not gain real detail when enlarged; larger ones are downsampled.
- Already square images pass through as the original File, without re-encoding. Transparent non-square images are composited on white. Output remains in the listing tab's memory; original files, gallery URLs and research database are unchanged.
- All selected images must prepare successfully before any upload. If decoding/encoding fails, the existing listing error handling receives the failing image index. No raw-image fallback and no partial upload initiated by preparation.
- Photo order, cover choice, 12-image limit, rights confirmation, existing-image guard, listing mappings, runner and publish registry retain their previous behavior. Existing/preuploaded photos and published listings are not retroactively modified. Direct manual uploads on the Mercari website outside the extension are not intercepted.
- Diagnostic events: PHOTO_SQUARE_READY (original/output dimensions, padded flag, bytes) and PHOTO_NORMALIZE_FAILED.
- No new permissions or storage migrations.

## Validation

- `node --test tests/*.test.cjs`: 32 existing tests pass.
- `python tests/photo-fit-browser.py`: offline Chromium with real Canvas, JPEG encoding, image decoding and DataTransfer against a simulated listing DOM. Requires Python Playwright, Pillow and Chromium (override executable with CHROMIUM_PATH). Tests cover portrait/landscape, square pass-through, transparent PNG, EXIF rotation, panorama/WebP, remote gallery, cover selection and ordering, invalid image rejection, existing photos and 12-image batch.
- No live Mercari/eBay request or publication was performed. Use Save Draft with one poster, reopen the draft and check every preview before Publish Live.
