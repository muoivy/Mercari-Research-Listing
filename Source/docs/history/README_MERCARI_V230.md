# eBay Bulk Research + Mercari Listing Queue v2.3.0

## Upgrade without losing eBay data

**IMPORTANT:** The existing eBay database is stored within the installed Chrome extension ID. To upgrade an existing **Load unpacked** installation and preserve its eBay IndexedDB, copy the *contents* of the new `ebay-bulk-research-standalone-v2.3.0` folder **over the files in the currently installed extension folder**, keeping the same original folder path, then press **Reload** for that existing extension in `chrome://extensions`. Do not delete the existing extension first. Optionally export the eBay database to JSON before updating as a backup. Installing this build as a second distinct extension gives it separate storage/IndexedDB; the old listings will not appear automatically.

1. Back up your original extension folder and export eBay DB JSON.
2. Copy v2.3.0 files into the original folder that Chrome has already loaded; overwrite matching JS/HTML/CSS/manifest and add new Mercari files.
3. Go to `chrome://extensions`, reload the existing eBay extension (do not remove it).
4. Open **Bulk Dashboard**. Original sections 01 Collect / 02 Fetch / 03 Gallery / 04 Filter & Rank remain. New section 05 is Mercari Product Editor & Listing Queue.
5. On Filter & Rank click **+ Queue** beside a product, or **+ 100 sản phẩm trang này**, or **+ Toàn bộ Filter hiện tại**.
6. Set **Niche Mapping** (template matching Mercari EXACTLY, expected ZIP 64093, condition, weight, carrier). Save mapping. Select the item and edit Title to 1–80 characters and Price to $1–$2000.
7. Confirm rights for the product content/images. Click **Prepare selected on Mercari**. It will open/reuse the same-profile Mercari Create Listing tab, confirm **Ships from** and expected ZIP, and fill one listing at a time.
8. If the eBay product has cached and verified `galleryImages`, the extension can transfer up to 12 images directly from the eBay image CDN (no item tab). Otherwise it opens the local-photo test panel on Mercari. It never silently invents or substitutes media. Choose All/Cover per item.
9. Check the result and click **Save Draft (xác nhận)** explicitly. Open the saved `/sell/draft/<id>/` page and click **Verify Reopened Draft**. Export **Mercari JSON Log** when there are warnings or failures.

## Ships-from guard

Preflight runs **before any form modification**:

- Wait up to 13 seconds for `#sellName`, `SellPhotoInput`, and `[data-testid="ShipsFrom"]` containing a 5-digit postal code.
- If fields have not appeared and the form is completely blank, reload the Mercari tab **once**, then wait up to 22 seconds.
- If Title, Description, Price, or photos are already present, **do not reload** automatically; stop and preserve unsaved work.
- If the ZIP differs from mapping (default `64093`), stop without changing the account's shipping address.
- If still absent after one reload, stop; no reload loops, CAPTCHAs or 403/429 bypasses.

**Photo-first exception:** If you have *already* uploaded photos on a blank Mercari form, check **"Tôi xác nhận ảnh đã upload trước"**. In this mode, no reload is attempted and existing photos are verified for stable thumbnail loading, then reused without re-upload.

## Paced, user-initiated actions

A single explicit Prepare action handles a single listing. Click operations have varying UI-settling pauses; between form steps there are 1.1–2.4-second pauses. There is a **25–40-second cooldown before preparing another item**. These delays are reliability and rate-limiting safeguards, not an attempt to defeat anti-bot controls or simulate an actual person. No unattended batch publishing, no proxies/CAPTCHA bypass, no private Mercari API calls, no automatic List/Publish.

## Diagnostics

Export `eBay_Mercari_Queue_LOG_*.json` from the main dashboard. Logs include `SHIPS_FROM_PREFLIGHT_PASS`, `SHIPS_FROM_SAFE_RELOAD`, `SHIPS_FROM_RELOAD_SKIPPED_UNSAVED`, `SHIPS_FROM_GUARD_FAILED`, `SHIPS_FROM_ZIP_MISMATCH`, `PACED_STEP_GAP`, `QUEUE_PACED_COOLDOWN`, `QUEUE_PREPARE_*`, `EBAY_GALLERY_IMAGE_READY`, `EBAY_GALLERY_IMPORT_FAILED`, `PHOTO_PREVIEW_STABLE`, `PHOTO_UPLOAD_DOM_SUCCESS`, `SAVE_DRAFT_CLICK_*`, `DRAFT_REOPEN_*`. No cookies, login secrets, original image file bytes, or raw title/description text appear in the report.

### Known limits and remaining live checks

- DOM selectors reflect Mercari's current interface; they may change. Real form automation needs to be tested in your signed-in Multilogin Mimic profile.
- Browser mock/local smoke UI was restricted by the container's browser policy. JS syntax, packaging and static requirements have been verified; this is not a live-Mercari pass.
- Images appearing in the DOM do **not** prove they persist; verify the saved draft and look for `DRAFT_REOPEN_DOM_VERIFIED`.
- eBay `galleryImages` are only available for products whose gallery was previously fetched and validated in eBay DB. Local Downloads files cannot be read automatically by arbitrary Chrome extensions.
- **You must have permission to use the images and listing text on Mercari**, and Shipping weight/Condition must reflect the actual item and packed shipment.
- Do not load both the separate Mercari TEST extension and this integrated build into the same profile while testing, to avoid duplicate content-script interactions.
