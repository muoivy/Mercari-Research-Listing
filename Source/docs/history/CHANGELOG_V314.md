# v3.1.4 — Shoes Size + Free Shipping Yes (2026-11-12)

- Added 29 **exactly observed** shoe Size options to the existing 21 T-Shirt options, grouped separately in Queue/Bulk UI. No guessed US/EU conversion; user must select a matching Mercari option.
- Validates Size against the Mapping family (T-Shirt or Shoes). For Shoes, create a Mapping with the **actual existing Mercari Template name** and category containing Shoes. No fabricated default shoe template was created.
- Uses CDP input to open the Size dropdown (confirmed in the user's Mimic test), then standard DOM option click, verifies React input and closed dropdown, keeps a single CDP attachment through DOM selection and verification, then detaches immediately.
- Re-checks and (at most once) repairs a Size reset after Shipping/Price. Publish guard requires the exact Queue Size to still be present.
- Adds **Free Shipping → Yes** in Mapping and automates the separate *Offer buyers free shipping?* control. An existing Yes is verified without re-clicking; if No, tries DOM then CDP fallback. This is **not** the shipping-label/carrier selection.
- **Important cost impact:** Choosing Yes means the SELLER pays for shipping. The Mapping toggle is on by default, including previously stored profiles with no such setting; users can opt out per Mapping.
- Preserves all existing Queue/Registry storage keys; does not modify seller ZIP or automatically publish without the existing workflow's explicit authorization.
- Synchronizes Dashboard and Runner content version checks to v3.1.4.
- Shipping Yes automated path and full live listing **must still be verified on Mimic**; locally checked with mocks/static tests only.

## Install

1. Backup old extension ZIP and make sure any running batch is stopped.
2. Unpack this ZIP, load as unpacked extension in the SAME Mimic profile. Prefer update/replace the old installation only after backing up its browser storage: a fresh extension ID can cause separate Queue storage.
3. Reload the Mercari /sell/ tab and Dashboard; close DevTools before CDP.
4. In Mapping, verify Ships from ZIP, template, category, carrier, weight, and **Free Shipping Yes** before running a batch. The seller bears the shipping cost with Yes.
5. For a Shoes Mapping, choose the real template and a Shoes category, then choose the exact Shoes Size in the Queue (or compatible Bulk group).
6. Test a single Prepare/Draft first; inspect event codes `NICHE_SIZE_VERIFIED`, `SIZE_RECHECK_PASS`, `SHIPPING_PAYER_VERIFIED`/`SHIPPING_PAYER_ALREADY_YES`. Only publish after live verification.
