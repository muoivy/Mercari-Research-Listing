# v3.4.10 — Extended Size System

- Extend the shared Size catalog with all 74 Women options captured from Women > Tops & blouses > T-shirts, preserving all 21 Men and 29 Shoes options. Explicitly distinguish Men Regular/Tall/Big from Women Standard/Petite/Maternity/Tall/Juniors/Waist (Inch). Both Bulk Edit and individual Queue cards use the same catalog. Existing exact saved Size labels remain unchanged; no database migration.
- A T-shirt mapping allows both manually selected apparel size systems. Women T-shirt category now activates required Size checks. Shoes mappings still use only Shoes sizes. Direct mode keeps the Category chosen by Mercari; never converts a Men size to a Women size or vice versa.
- Match the exact option aria-label and visible text for clothing; retain existing Shoes matching. Reject missing or ambiguous selections. Direct mismatch reports the requested size and actual Category for review, retaining the pre-submit form. Recheck the selected label, group, field value and Category before submission. No changes to shipping, research, galleries, publication or permissions apart from version guards and Size verification.
- Offline validation: 167/167 Node tests passed, including all 95 apparel labels compared with the supplied dropdown HTML fixtures, exact Women CDP selection, group mismatch and existing matching text rejection. Extended Size Queue and Direct Listing Chromium suites passed with simulated storage/form controls; generated bundles and runtime syntax checked. Live Mercari/Mimic behavior and real submission were not tested.
- Upgrade by replacing files in the existing unpacked extension folder, then reload. Finish/stop any active batch first and start a new test listing in a fresh form; do not clear storage. Choose the actual size manually; if auto-selected Category conflicts, review the form and correct the product/card configuration before a new attempt. Test one draft first.

# v3.4.9 — Sold Detail / HTTP 410 Diagnostics

- Fix the premature HTTP 410 rejection in Shop Research only. A normally navigated Sold page whose HTML is already supplied can still show product details with a 410 response. Read only its existing DOM when Sold is confirmed by an image status, disabled Item sold button, or gallery Sold out text, the item and shop match, and Gallery, Description and reference price are complete. The normal two-stable-snapshot and image-quality verification remain required. Do not reload or add an alternative request path. A genuine missing page is still an item error, and incomplete Sold content remains an error after the bounded wait. HTTP 404 remains an item error; access denials, 403/429, CAPTCHA and identity checks remain enforced.
- Attribute HTTP 404/410 navigation timing to the corresponding item route, not an earlier route; keep access-denial codes conservative. Old 410 error records can be selected for a normal re-read; successful reads replace the old error without deleting the product. Preserve the existing database schema, tab reuse, image cache, reference-price rule, and all listing workflows.
- Offline validation: 158/158 Node tests; Shop Detail DOM and Shop Research Chromium suites passed, including 12 synthetic Sold/410 DOM cases and the supplied detail HTML. A separate attempted Chromium navigation to a synthetic intercepted 410 response was blocked by the environment before navigation; actual Mercari/Mimic network response and Sold HTML are not verified. The user's screenshot demonstrates visible Sold content, not the HTTP status of that manually opened document.
- Safely stop the current job and reload the same extension folder. Select affected 410 items and use Read details again only when collection is permitted. Do not clear storage or remove the old extension. No changes to Auto Listing eligibility or publication.

# v3.4.8 — Shared Mapping Shipping Flow

- Build both Template and Direct sequences from one shared mapped form tail (Size, Shipping, Price, Size recheck, Shipping payer). Direct skips the template and uses its own Description; Category remains read-only, No Brand and the actual Condition behavior are unchanged. The per-card Mapping remains the source of carrier, weight, shoebox, ZIP, and free-shipping settings; sale price stays on the Queue card.
- Replace the Direct-only Shipping text gate with a shared enabled-control resolver. Mercari may leave the initial `Add title and category to enable shipping` text in an enabled read-only input; this text alone no longer blocks opening the normal Shipping modal. Require a visible, enabled control, check ancestors for disabled/inert state, and reacquire the live node before click. A disabled input cannot be bypassed by clicking its wrapper. A wrapper-only legacy layout is supported only when no explicit control exists and the wrapper is usable. Missing Direct category still blocks.
- Both paths use the existing weight/optional shoebox/Next/exact carrier/Save flow. A successful verified modal save remains required; the placeholder itself is not proof of saved shipping. Direct shipping failures pause the existing form for review rather than restarting it. Final publish/draft checks, data, registry, and permissions remain unchanged.
- Offline verification: 155/155 Node tests; Direct Form, Direct Queue and Submission Readiness Chromium suites passed; six focused Shared Shipping scenarios passed (Template/Direct enabled placeholder, disabled input, aria-disabled ancestor, empty category, and no modal). The full Shipping regression browser suite exceeded the execution time limit and was not confirmed in this release. No live Mercari/Mimic form or real submission was tested. The reported screenshot suggests a stale placeholder, but its actual enabled state was not supplied as HTML.
- Update using the same unpacked extension folder. Safely stop the old batch and verify no submission occurred before closing its old form. Reload and start a fresh Save Draft test with one eligible card; do not resume a form using the old content script. Keep all Queue and database records.

# v3.4.7 — Direct Form Ordering & Field Verification

- Correct the Direct form sequence: Title, Description, No brand / Not sure, actual Condition (New by default), read-only Category verification, dynamic fields, Prepaid Shipping, Price and final verification. No template/category click. Category and shipping readiness are separate; shipping readiness is checked after selecting Prepaid label and before opening the modal.
- Use one resolver for No Brand input and label, including the supplied sibling checkbox/label inside `NoBrandLink`; verify current live DOM after React replacement. Verify New using the `ConditionNew` radio in its live label. Repeated fill does not toggle an already checked control. Explicit non-New conditions remain unchanged.
- For Direct Brand, Condition, Category or Shipping readiness failures, park the batch at the existing pre-submit form checkpoint and show a specific review message. If the page still lacks Category or has disabled Shipping, do not bypass the guard. Existing publish/draft validation, photo handling, Registry and data schema remain unchanged. No new permissions. Confirm actual goods, brand, condition and content rights before listing.
- Offline validation: 154/154 Node tests, Direct Form, Direct Queue and Submission Readiness Chromium suites passed. Direct Form fixture uses the supplied sibling checkbox and New label, simulates React replacement, verifies step order, independent shipping lock, idempotent selections and read-only submission checks. Shipping success is simulated for the Direct Form verifier; real Mercari/Mimic form hydration and live listing are not tested.
- Update: stop the current batch safely; check that no listing/draft was submitted before closing the old pre-submit tab. Reload the existing extension, open its Dashboard and start a fresh batch for the selected eligible item(s). Do not resume an old tab containing an earlier content-script version. Keep the same extension folder and storage.

# v3.4.6 — Direct Listing Form Defaults

- Direct Listing only: keep the Category already selected by Mercari. No template or category selector clicks, and no mandatory match against the competitor reference category. A missing/invalid category or locked shipping still blocks the form; existing pause/resume guards remain in effect.
- Default to New for new and previously unset Direct Queue conditions; retain explicitly selected alternate actual conditions rather than silently relabeling them. The Queue and Shop handoff expose the condition for accuracy. No brand / Not sure uses the existing verified checkbox workflow, independent of the shipping Mapping in Direct mode. Confirm that these values accurately describe the goods and that all content and images are authorized before listing.
- Keep eBay/Amazon template mode, per-item sell tabs, image fit, shipping, price, Registry, Retry/Relisting and all storage keys/schema unchanged. No new permissions.
- Offline validation: 154/154 Node tests, Direct Form and Direct Queue Chromium tests passed. Fixture verifies auto-selected Category differing from reference, New, No Brand, and blocks on missing category/locked shipping. Actual Mercari/Mimic UI and live listing remain untested.

# v3.4.5 — Mercari Direct Listing

- Add `+ Queue` in Shop Research for selected products with complete details. Requires explicit confirmation of ownership, actual goods and permission to use images and description. Choose an existing shipping Mapping (or create a shipping-only Mapping with blank Template) and the actual Condition, either at handoff or per card. Existing preparation/export controls remain available.
- Direct cards use a `mercari:m...` identity and carry a separate description, reference category, reference price, condition, gallery snapshot and authorization. Default selling price is the verified reference price (strikethrough, otherwise current price); source cost is blank. Edit title/description/price and verify weight, ZIP, carrier and size before Start. Same source ID and confirmed own Mercari item IDs are blocked by existing Queue/Registry logic. Cross-source product identity is not automatically deduplicated.
- Direct mode uploads the gallery first, fills Title and Description (5+ words, max 1000 characters), waits for matching Category and enabled Prepaid Shipping, and never clicks the listing template or category selector. If Category is missing/mismatched, the Auto Listing batch parks the current tab; select the correct category manually and resume via Queue, without clicking List or Save Draft. If the form is already applied to a template, the same guard stops. Manual Prepare remains a separate fresh-tab operation.
- Actual Condition supports New/Like new/Good/Fair/Poor. Automated Brand currently supports only accurately applicable No Brand / Not sure, as in existing verified path; branded items requiring a named Brand must be handled manually. Size options and carrier/ZIP/weight checks reuse the existing Mapping and verified form functions.
- Keep the single persistent engine, page recovery, preview check, Registry, Retry/Relisting and per-item sell tabs. Both draft and publish verify exact description and category, existing shipping and photos; never enable a disabled control or bypass a platform restriction. Add only exact Mercari image CDN host permission for normal authorized media transfer; validate Item ID and bytes. Existing gallery quality and square fit unchanged.
- Tests: 153/153 Node tests; Direct form and Direct Queue Chromium suites, Shop Research regression suite passed offline. Worker mock verifies category pause/resume on same tab without a second import. Live Mercari category hydration, branded UI, image CDN, and complete end-to-end listing on Mimic remain unverified.

# v3.4.4 — Optimized Tab Detail Reader

- Replace the direct HTML detail fetch with a single, sequential background browser tab for normally accessible pages, only when collection is permitted. Do not alter credentials, headers, browser identity or access restrictions. No fallback transport or automatic retry. No added extension permissions.
- Read the existing DOM as soon as two consecutive complete snapshots agree, even while other page resources are loading. Validate exact item and shop, canonical URL, and gallery completeness. DOM polling is bounded to 20 seconds. Preserve original-image selection and 10-minute verified image cache. Save Description, price, Gallery and per-item diagnostics using the existing database contract.
- Skip products already marked ready with complete verified Gallery, price and Description. For previous STOP/access-denial records, require an explicitly opened product tab and user confirmation that collection is permitted and the page can be accessed normally; do not automatically navigate those records. Records without a corresponding open tab are skipped, preserving their previous error. New access restrictions, CAPTCHA, login, unexpected navigation and tab failures stop the batch; keep the owned tab for inspection when possible. Never close a user-opened tab. A 404/410 or identifiable missing listing is a per-item error.
- Keep the one-second interval between detail items, Smart Scan Completion, Mapping, staged handoff, database schema, all listing functions, and the existing Dashboard controls. Normal completion closes only the owned detail tab. The Dashboard must remain open.
- Validation: 147/147 Node tests; three targeted offline Chromium suites (Shop Research UI, Detail DOM fixtures, Manual Dashboard). Supplied HTML reads a $28 reference price, 918-character Description, one image; the multi-image fixture reads 7/7 gallery URLs. Browser API, IndexedDB contract and CDN dimensions are simulated in the UI tests. No live Mercari or Mimic testing; no guarantee of access or speed. A navigation HTTP code is available only when the browser exposes it, otherwise recognizable error-page DOM is used.

# v3.4.3 — Shop Detail Diagnostics

- Display the existing per-item `detailError` inline and in the detail dialog. Old errors remain readable without fetching again.
- Record the timestamp for new errors, identify missing Title, Shop, Gallery, Description, price and unverified images separately, and preserve the latest issue in batch progress and summary.
- No change to request strategy, stop/retry behavior, image selection, queue, storage schema, or marketplace access policy. Sold items are not categorically rejected.
- Exact cause of the reported Sold-item failures is not verified; inspect the stored message.
- Validation: 140/140 Node tests and two offline Chromium suites passed, including saved errors, failure summaries, supplied gallery and description HTML. No live Mercari or Mimic request tested.

# Mercari Research & Listing v3.3.20

Bulk Relisting of selected unresolved publish attempts. Baseline: v3.3.19. Source-price exports, mapping, and listing workflow remain unchanged.

## Install or update (Chrome MV3)

Extract the archive. Back up your data using the existing export buttons before updating.
Finish or stop any active listing/research batch. To preserve the extension identity and local data,
copy the contents over the existing unpacked extension directory, keep its path unchanged, and
reload it in `chrome://extensions`. Refresh marketplace tabs. Do not remove and reinstall the extension.
For a new installation, use Load unpacked and select the folder containing `manifest.json`.

The archive contains the ready-to-load runtime, source modules, offline regression tests and historical docs.
No Node.js, build step, or additional extension permissions are required to install the supplied archive.

## Relisting selected (v3.3.20)

Finish the previous batch. Select cards with unresolved publish results (pending registry), inspect Active and Drafts and close their old listing tabs. Click Relisting selected beside Start, then confirm once. This button explicitly starts a **Publish LIVE** batch (even if the mode was Draft) for only the allowed recovered cards, using the current limit and gap. Confirmed records, existing result evidence, stale attempts, unselected/ordinary queued cards and open old tabs cannot be retried by this action. The worker authorizes the allowed cards together under Queue and registry locks, then the normal preflight and publish engine handles the batch. A paused job cannot be replaced by this action. If start fails, the recovered cards remain available for a new manual Start; no blind resend. The single-card Retry Listing still just resets the card. The local registry detects known duplicates by source identity; the extension cannot verify that no external listing exists, so manual review is required. No new permissions or storage keys.

## Manual retry (v3.3.19)

Stop the Engine safely or finish the old batch. Check Active and Drafts on Mercari for the exact product; inspect any parked tab. Only if no result exists, close the old listing tab, click Retry Listing on the pending card, and confirm. The card returns to queued with its title, price, mapping and photos intact. Select the desired cards and explicitly Start a new batch (do not Resume the old batch). Confirmed products and unresolved current/future items in a paused batch cannot be reset. A new attempt is not automatically sent. The extension cannot prove the absence of a server-side listing; review the actual account first. If an old tab ID is still present, inspect that tab rather than closing an unrelated one. Old batch counters remain historical.

## Mercari tab lifecycle (v3.3.16)

- Auto Listing and manual Prepare use the same `mercari-listing/engine/tab-manager.js` and `page-readiness.js`. Each Prepare opens its own fresh tab instead of reusing an unrelated existing listing. The manual Open Mercari button can focus an existing non-engine-owned Create Listing tab.
- Wait for the exact `https://www.mercari.com/sell/` URL, navigation to settle, and DOM readiness. Missing URL and `about:blank` are transitional, not errors. Require title, photo input, description, price, template control, Ships from and matching ZIP. Category-specific fields still hydrate after the template step. Require the current content script version and Size support.
- At most three reload attempts per new tab before importing photos. Version recovery shares that budget. Reload only the original verified empty Create Listing page. An explicit 404/temporary server-error page or incomplete empty form can be reloaded. If the page cannot report its state or navigation stays incomplete, stop rather than guess that reloading is safe. Never reload login, CAPTCHA, blocked, redirected or already-filled pages in this guard. The classifier uses DOM text, not HTTP status codes.
- If tab creation fails, pause at the current item without advancing the queue. Resume explicitly retries opening the tab. If creation is interrupted before the tab ID is stored, the engine pauses rather than adopting an arbitrary tab. An untracked empty tab may remain open; inspect it before resuming. If a known tab fails readiness, keep its ID and reload counter; repair the original page manually and Resume. The exhausted budget is not reset. If the original tab is closed or navigated away, inspect it and start a new batch only when appropriate.
- Manual Save Draft checks the prepared filled tab without reloading it. The new recovery is only for the pre-import stage; existing gallery/fill retry policy and submission reconciliation remain unchanged. Do not manually submit while the engine is paused.
- No new permissions, database migration, Mapping change or new automatic background batch. Default inter-item delay remains 45 seconds minimum with the existing randomized increment.
- Live Mercari/Mimic has not been tested. The stricter required-field check may need adjustment if Mercari changes its layout.

## Submission readiness (v3.3.14)

- Publish verifies the actual List control; Save Draft verifies the actual Save Draft control. Both retain the complete existing field and photo checks. A hidden, missing, ambiguous, disabled or aria-disabled action is never treated as ready.
- If the action is unavailable, the read-only preflight polls the full form for up to 12 seconds. If the action remains unavailable, the engine pauses at the current product, leaves its Mercari tab open, marks the card for inspection and does not advance the batch.
- If the site explicitly refuses either action before any click is scheduled, the engine also parks the form when the action control is unavailable. Any ambiguous post-click result follows the existing reconciliation and duplicate prevention rules; no extra submission is attempted.
- Inspect the original tab and resolve the missing required information before clicking Resume in the extension. Do not manually click List or Save Draft while the paused batch is pending. Resume rechecks the original form against the original batch snapshot; edits to Queue/Mapping do not change that snapshot. If the original tab has closed, navigated, or lost verification state, inspect Mercari for an existing result before starting a new batch.
- Other item errors retain the existing handling. This is not a bypass of Mercari requirements. The real reason for the disabled action cannot be determined from the card screenshot alone.
- Validation: 83/83 Node test cases (including persistent runner integration scenarios), and offline Chromium submission-readiness integration passed. Live Mercari/Mimic was not tested.

## Mandatory US-only Bulk Research (v3.3.9)

Search requests include `LH_PrefLoc=1` (US Only on ebay.com). IDs collected from search are candidates, not proof of location. Fetch Metrics checks the item-local Shipping `Located in:` field or dedicated item location row. An explicit US country is required before metrics/gallery enter the usable results. Missing/ambiguous locations remain unverified; other locations are excluded. No extra requests or location setting.

Existing IndexedDB records are retained. Legacy location/metrics records need one Fetch Metrics pass under the new policy before appearing in Filter & Rank. Pending and excluded candidates are not included in the results CSV, US database JSON, Gallery downloads, or new Bulk Queue intake. Existing Listing Queue, published history and Manual Research are not retroactively modified. The US JSON export is no longer a full raw-database backup. Back up raw legacy data with the previous version if needed. Refresh eBay tabs after updating. Location means seller-declared item location, not proof of actual dispatch origin.

## Copy Google Sheets (v3.3.13)

After completing a batch, click **Copy Google Sheets (N)** in the Mercari Listing toolbar, select the first empty row in column A of your Google Sheet, then paste with Ctrl+V. No Excel, import file, new permission or Google sign-in is required in the extension. The copied rows have four tab-separated columns in the same order as Excel export and no header row (for an existing sheet). The IMAGE formula is copied as raw text so Sheets evaluates it, not Excel. Source titles are flattened to one cell and formula-like text is escaped to prevent unwanted spreadsheet formulas. If automatic clipboard access is blocked, the extension opens a selectable text dialog for manual copy. If a cover URL is missing, its cell is blank; external image availability and Sheets formula evaluation are not verified by the extension. Use a US/decimal-point sheet locale for the USD numeric values.

## Export completed listings (v3.3.12)

In Mercari Listing, click **Export Excel (N)** in the top toolbar after the Engine stops. The workbook contains the complete current Queue's successful drafts (`draft-navigation-observed` or `draft-verified`) and confirmed published products. It is independent of selection and filters. Pending/unverified results are excluded.

- Columns: Product Link (original Amazon/eBay link, including a stored eBay variant), Product Image (IMAGE formula containing the card preview URL), Mercari Title (current saved card title), Giá nguồn USD (stored numeric `sourcePrice` captured when the item entered Queue). Missing or invalid source prices are blank with a warning; never substitute the editable selling price. Google Sheets copies the same value in column D without a header. No historical price/title reconstruction.
- The same image URL used by the card is stored in an actual Excel formula, `=IMAGE("https://...")` (plain `IMAGE` in worksheet XML, without `_xlfn.`). No image downloads, embedded media, or alternate URLs. A missing URL produces a blank cell and a warning in the export feedback. Long URL literals are split into concatenated strings without changing their contents.
- Image display requires a spreadsheet application supporting IMAGE, a network connection and permission to access the external image host. Excel versions may require the standard future-function prefix for IMAGE; plain IMAGE is emitted by request for Google Sheets compatibility. Unsupported applications may show #NAME? and blocked/unavailable image URLs may fail to render. The extension exports the URL formula without checking CDN availability.
- Exports are local and user-initiated, with no external library, new permission, or listing action. Keep the Dashboard open until the download begins. Export before clearing Queue; the Published Registry does not retain all required export fields.

Run `node tools/build.mjs` after editing source modules. Offline integration test: `python tests/listing-export-browser.py` (Playwright, Chromium, openpyxl).

## Carrier selection (v3.3.7)

- Resolve the carrier by the exact normalized `data-display-name` of visible `AvailableShippingOption` rows in the Shipping modal. Labels such as New, prices and transit estimates do not affect the match.
- Preserve legacy markup support without the attribute: compare the service name before the price or separator, ignoring a leading New badge. Never use a prefix or substring match. Do not use a fixed shipping-class ID (IDs may vary by parcel and rate).
- Wait for the mapped carrier to render, verify that its current radio is uniquely selected (including after a React re-render), and wait until Save is enabled. Recheck the current selection just before clicking Save. Missing/ambiguous/disabled services stop safely; never substitute a different service.
- The supplied HTML fixture includes all seven carriers, including USPS Media Mail with the New badge. Browser regression tests simulate the click/Save handlers offline; this does not establish live Mercari availability or successful server-side saving. If Mercari requests further confirmation or shows item restrictions, inspect them before continuing. Media Mail must only be used for eligible items.

## Shipping compatibility (v3.3.6)

- On the legacy Shipping weight page, select and verify Shoebox Yes when enabled in Mapping.
- On the recognized weight-only Shipping page (Shipping title, PackageWeightNote, PackageWeights, lb/oz fields and Next), proceed without a Shoebox control. Record the absence explicitly in runtime verification, not as a checked control.
- Verify the total weight in ounces, including equivalent lb/oz normalization. Keep the existing Mapping carrier selection; do not automatically use the recommended shipping label or select a different carrier.
- Unknown or incomplete layouts, weight mismatch and unavailable/multiple mapped carriers still stop the form before saving. The carrier screen is tested using an offline mock of existing selectors; confirm it in the actual Mercari form before batch publishing.
- Shipping weight and carrier handling is now isolated in `mercari-listing/content/shipping-class.js`. Publish preflight recognizes the verified weight-only state while preserving all other checks.

## Manual Research

- Compact grouped statistics, single-line desktop filters and toolbar, selected-row highlighting, direct source links, sticky table header, bottom pagination, and responsive table scrolling.
- Distinct success/error/warning feedback with dismissible action messages. Stale Queue-add notices clear when Queue membership changes. Broken thumbnails display a placeholder; original photo URLs remain untouched.

- GET PRODUCT captures into the same internal JSON (`manual_research_products`, schemaVersion 1).
- Filter by source, title/ID, price, or listing state.
- Choose a Mapping from the existing saved Listing mappings directly in the Manual Library.
- Add one or several eligible products to the shared Queue. Already queued, published, pending-confirmation,
  and missing-gallery entries cannot be added again. Selection for deletion and export remains independent.
- Additions are disabled while the engine is running or stopping. A paused or paused-attention
  batch allows local Queue preparation only; the saved batch snapshot is not changed or resumed.
  The Manual UI shows the reason when Queue is unavailable, and refreshes after clear/undo and other
  Queue mutations. Resume still refers to the previous batch. Review listing title, price,
  mapping, item details, and images before running an explicit Draft/Publish action. Only use images and
  information you are authorized to use for goods you own; follow applicable marketplace rules.
- The dashboard remembers the last workspace using a separate UI-only localStorage preference.

## Mapping profiles

- `+ Mapping mới` starts a separate creation draft and keeps the current Mapping selection unchanged. The creation form starts blank, with the default USPS Ground Advantage carrier and Free Shipping Yes; product-specific checkboxes must be chosen deliberately.
- `Tạo Mapping` only appends the new ID to the existing Mapping store through the serialized worker. It never rewrites Queue, Undo, registry, or existing saved profile fields. Built-in and custom duplicate IDs are rejected. Concurrent stale Mapping requests require a reload.
- `Hủy tạo mới` discards the draft without writing storage. Existing Mapping selection and saved form are restored. The new profile is available in all selectors once saved, but not applied automatically to any item.
- Regular `Lưu Mapping` editing behavior remains separate. Explicit editing can still change the selected profile and its ID as before. This fix does not reconstruct profiles overwritten in earlier versions.

## Listing Queue

- `sourcePrice` is captured only when a new product enters Queue; the existing `price` remains the editable Mercari listing price. Legacy records without a known original source price show an em dash. No price migration or recalculation.
- Readiness indicators, title counter (80 characters), used/available image counts, ready selection, and readiness filters. Choose Draft or Publish in the existing Engine section. Bulk Gallery counts can be refreshed locally with the new button; the actual source gallery is checked before scheduling a batch. Prepare with local photos remains supported.
- Queue client delegates mutations to the single service-worker repository; worker status updates use the same serialized writer. Stale Queue/Mapping snapshots are rejected with a reload instruction. The first successful writer wins; unsaved conflicting edits are not automatically merged. Clear/undo and Mapping edits are atomic with the Queue. A stale Start is rejected. Existing storage keys and engine snapshots remain compatible.
- Preflight skips invalid, published, or unresolved entries before scheduling. It does not guarantee a live form will pass; all original live validation and user-initiated listing requirements remain.

## Core Module Refactoring

- `bulk-research/` contains independently editable source sections for connection, request control, Collect, Metrics, Gallery, Filter & Rank, table, exports, settings and task lifecycle.
- `mercari-listing/content/` contains source sections for native DOM helpers, Template/Title/Brand/Condition/Price, separate Shipping class, dynamic Size, shipping payer, draft and publish verification, form runner, Photo Panel, Image Fit and Upload, message routing.
- The generated `dashboard.js` and `mercari-content.js` retain their original injection paths, closure and operation order. Their bodies were verified exactly equal to v3.3.1 after replacing the version. The durable engine, database, mappings and permissions are unchanged.

## Develop

Edit modules in `manual-research/readers/`, `bulk-research/`, `mercari-listing/workspace/` or `mercari-listing/content/`. After editing them,
run `node tools/build.mjs` (Node 18+). This deterministically regenerates the `manual-research/product-reader.js`, `listing.js`, `dashboard.js`, and `mercari-content.js` runtimes without installing dependencies or fetching network resources.
Do not edit generated runtimes directly. `node tools/build.mjs --check` detects stale bundles and version drift.
The generated source sections use the manifest version via `@MRL_VERSION@`; synchronize remaining legacy guards (persistent runner and HTML) before releasing.

Run `node --test tests/*.test.cjs` for Node regressions. Browser tests use Python Playwright and installed Chromium
(`CHROMIUM_PATH` may override `/usr/bin/chromium`). Run `python tests/manual-queue-browser.py` or any other
`tests/*-browser.py` file. They exercise local fixtures and mocked Chrome APIs; they do not publish live listings.

See [Architecture](docs/ARCHITECTURE.md), [Changelog](CHANGELOG.md), and [Validation](docs/validation/RESULTS.md).
Historical release documentation is preserved under `docs/history/`.

## v3.4.0 — Mercari Shop Research (phase 1)

Thêm tab thứ tư, **Mercari Shop Research**, phát triển trực tiếp từ v3.3.20.

1. Mở các trang shop Mercari `/u/.../` trong Chrome. Tại dashboard, mở Shop Research, bấm Làm mới tab / DB và chọn đúng tab.
2. Khi được phép thu thập dữ liệu, bấm Quét shop. Collector cuộn từ đầu trang, lưu các ID duy nhất theo từng snapshot, phục hồi vị trí cuộn ban đầu nếu tab/bộ lọc không đổi. Có thể tạm dừng; quét lại không tạo ID trùng. Trong v3.4.0, nếu số ID không khớp bộ đếm trang, kết quả được đánh dấu chưa đầy đủ (đã thay đổi ở v3.4.1, xem bên dưới). Giữ dashboard và tab shop mở.
3. Chọn sản phẩm trong thư viện và bấm Đọc chi tiết đã chọn. Trong v3.4.0–v3.4.1, một tab chi tiết do extension tạo được tái sử dụng tuần tự; v3.4.2–v3.4.3 đọc HTML trực tiếp (lịch sử); từ v3.4.4 dùng lại một tab nền với bộ đọc DOM tối ưu (xem mục đầu README). Không tự đi qua login/CAPTCHA/redirect. Dữ liệu gồm title, giá hiện tại, giá gạch, giá tham chiếu, description nguyên văn, category, condition, likes nếu có, gallery URL và kích thước kiểm tra được. Giá tham chiếu = giá gạch nếu có, nếu không dùng giá hiện tại.
4. Gallery ưu tiên URL `/photos/...` bỏ tham số width/height/quality, chỉ chọn sau khi ảnh decode thành công và không nhỏ hơn ảnh từ source. Nếu không được, giữ URL lớn nhất quan sát trong DOM. Không resize/crop/re-encode ảnh, không tự suy ra ID ảnh chưa thấy. Nếu chỉ còn thumbnail nhỏ hoặc ảnh không tải được thì chi tiết chưa đầy đủ. URL không resize không bảo đảm là file nguyên bản người bán tải lên, vì CDN có thể đã xử lý ảnh.
5. Lọc/sắp xếp theo shop, title/ID, giá, trạng thái và chi tiết; phân trang, xem gallery/description, xóa và xuất JSON.
6. Chọn Mapping dự kiến và Chuẩn bị Queue. Bản ghi `staged` chỉ chứa dữ liệu tham chiếu; chưa ghi vào Mercari Auto Listing, chưa có giá vốn hoặc sản phẩm nguồn. Có thể bỏ chuẩn bị hoặc xuất dữ liệu đã chuẩn bị. Chỉ đăng hàng hóa thực tế bạn có, với nội dung/ảnh được phép sử dụng.

Database `mrl_shop_research_v1` gồm stores shops, products, sessions, staged, độc lập với các DB và Queue cũ. Chưa kết nối Shop Research vào engine đăng bán ở giai đoạn này. Không thêm quyền Chrome mới. Giữ baseline bằng cách cập nhật cùng thư mục extension và Reload, không Remove.

Kiểm thử: Node 121/121; Chromium kiểm tra DOM thật từ HTML mẫu và luồng giao diện với tab/repository/CDN mock; Manual Dashboard regression pass. Chưa kiểm thử trực tiếp AJAX Mercari, giao dịch IndexedDB thật hoặc kích thước CDN thật trên profile Mimic. Môi trường kiểm thử offline chặn điều hướng trang local; các kiểm thử UI dùng repository mock. Source Sold chưa được cung cấp, cần kiểm chứng thêm.

## v3.4.1 — Smart Scan Completion

- Items trên hồ sơ chỉ là số tham khảo, không phải số sản phẩm bắt buộc phải thu thập. Không giới hạn cứng 50 hoặc 208 ID.
- Kết thúc khi ở cuối danh sách, không phát hiện ID mới, vị trí cuộn/chiều cao/viewport ổn định và không có dấu hiệu tải hoặc thẻ lỗi qua 5 lần kiểm tra liên tiếp (khoảng 8 giây ổn định, không tính thời gian xử lý).
- Nếu vẫn báo tải, có thẻ chưa đọc hoặc danh sách trống chưa xác minh được, sau 20 lần kiểm tra không có tiến triển ở cuối trang thì lưu trạng thái chưa hoàn tất. Dừng do lỗi, giới hạn lượt cuộn hoặc người dùng vẫn bảo toàn dữ liệu đã thu thập. Không vượt CAPTCHA hoặc giới hạn truy cập.
- UI hiển thị riêng số Items trên hồ sơ và số ID thu thập trong lượt quét. Trong lúc quét chưa biết tổng thực tế, dùng progress không xác định; chỉ đầy 100% khi hoàn tất danh sách hiện có. Đọc chi tiết tiếp tục sử dụng tiến độ theo số sản phẩm đã chọn.
- Dữ liệu v3.4.0 được giữ nguyên; quét lại để cập nhật trạng thái của lượt quét cũ. Database, Queue, Gallery, Description, giá, Mapping và logic Auto Listing không thay đổi.
- Kiểm thử offline: 129/129 Node tests và Chromium Shop Research UI. Chưa xác minh AJAX thực tế trên Mercari/Mimic; trạng thái hoàn tất chỉ có nghĩa đã đến cuối danh sách hiện có, không khẳng định đã thu toàn bộ hồ sơ.

## v3.4.2 — Background Detail Reader

- Nút Đọc chi tiết / Đọc chi tiết đã chọn giữ nguyên. Khi được phép thu thập, Dashboard gửi GET HTML tuần tự (không mở tab, không thực thi JavaScript trang, không gọi API riêng tư, không gửi thông tin đăng nhập); nghỉ 1 giây giữa sản phẩm, giới hạn 20 giây/request và 8 MiB HTML. Phải giữ Dashboard mở.
- Tái sử dụng inert-html.js và DOM Reader; xác minh URL, canonical/OG nếu có, Item ID và seller. Giá tham chiếu, Description, Gallery, category và condition giữ nguyên quy tắc hiện tại. HTML thiếu dữ liệu được báo lỗi/thiếu, không tự mở tab để vượt hạn chế.
- 404/410: báo lỗi riêng sản phẩm; lỗi quyền truy cập, 429, CAPTCHA/login, lỗi máy chủ, redirect, timeout hoặc phản hồi bất thường: dừng lượt đọc, giữ checkpoint. Tạm dừng hủy request HTML/đo ảnh đang chờ, không ghi đè sản phẩm chưa xử lý.
- Cache kết quả xác minh ảnh thành công 10 phút, tối đa 1024 cặp URL; có thể dùng lại timestamp đã lưu khi cặp URL trùng và còn hiệu lực. Không cache lỗi, không giảm chất lượng. Không đổi schema IndexedDB.
- Không thay đổi quyền Chrome, Smart Scan Completion, Mapping, staged handoff, Auto Listing hoặc các workspace khác.
- Kiểm thử offline: 138/138 Node, Chromium Shop Research UI với phản hồi HTTP/repository/CDN mô phỏng; Chromium inert parser với HTML người dùng cung cấp (1 ảnh + description 918 ký tự, gallery 7 ảnh). Chưa xác minh phản hồi HTTP thật hay kích thước ảnh CDN trực tiếp trên Mimic/Mercari. Không có cam kết tốc độ hay đầy đủ nếu trang yêu cầu JavaScript/đăng nhập. Chỉ dùng khi được phép.
