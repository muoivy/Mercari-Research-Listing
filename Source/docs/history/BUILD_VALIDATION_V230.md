# eBay Bulk Research + Mercari Queue v2.3.0 — validation summary

## Passed locally (2026-11-10)

- JavaScript syntax: every top-level `*.js` passed `node --check`.
- JSON manifest parsed successfully; MV3 version 2.3.0 and scoped eBay/Mercari host permissions.
- eBay `parser.js`, `gallery.js`, `bridge.js`, `db.js`, `dashboard.css`, `popup.css`, `popup.js` match v2.2.1 byte-for-byte.
- Research result table: 13 headings, matching 13 body cells and 13 empty-state colspan; gallery icon stays immediately before Price.
- Mercari preflight mini-test in Node VM: 64093 ready; other ZIP mismatch; missing ZIP; unsaved Title => pristine=false. All checks passed.
- Queue code includes a single safe reload after initial wait **only if form is pristine**; otherwise stops without reloading.
- DOM operations have per-action UI settling delays (varying), plus per-listing cooldown. No automatic publish.
- Archive integrity: `unzip -t` reported no errors.

## Not tested / cannot claim PASS

- A live signed-in Mercari session, image CDN transfers, Draft persistence and a production listing, because such a browser account is not available in this environment.
- Browser UI smoke test: installed Chromium browser is blocked by container administration policy when opening browser pages; hence no screenshot/visual browser verification was performed. CSS/HTML was reviewed statically.
- Headless Chrome-extension service worker did not start in this restricted environment. It should be tested in Multilogin Mimic on the user's machine.

## Prior live evidence from the separate Mercari TEST v0.1.1

- The user's test trace showed template, Title, No Brand, Condition New, 8 oz + USPS Ground Advantage, $28 and 3/3 stable preview thumbnails on the create form.
- The trace showed a Save Draft click and subsequent navigation to a draft URL, but the draft-form fields were not captured after hydration at that time.
- The v0.1.2 delayed-hydration draft verification code is included in this integrated build, still needs a live run.

This is a test-ready integrated extension build, not a guarantee of listing success or platform policy compliance. Review product rights, address, condition, weight and images before saving/publishing.
