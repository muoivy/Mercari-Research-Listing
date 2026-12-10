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

# v3.3.20 - Bulk Relisting

- Add Relisting selected to the batch toolbar with the number of selected pending attempts. Confirm once, then authorize only eligible selected attempts and start a Publish LIVE batch through existing preflight. Preserve per-card Retry Listing.
- Single and bulk recovery share worker eligibility checks; serialize the bulk update under Queue and registry locks and write eligible records together. Skip confirmed, stale, or evidenced results and open prior tabs. Reject active/paused jobs; recheck authorization at Engine Start. Do not change unselected cards, source data, prices, or other registry records.
- A known duplicate cannot be republished by Relisting. Unknown marketplace results require user verification; no live account scan or automated bypass of submission controls.

- Validation: 113/113 Node tests passed; three targeted offline Chromium suites passed (bulk Relisting, individual recovery, and Manual Queue). Engine Start authorization and submission are tested with mocked Chrome APIs; no live Mercari listings or account-wide duplicate scan performed.

# v3.3.19 - Manual Listing Recovery

- Add Retry Listing for cards with an unresolved publish reservation. After explicit user confirmation that no live listing/draft exists and the old listing tab is closed, reset only that card to queued. No automatic submission.
- Authorize retry in the Service Worker under both Queue and registry locks; compare attempt and item snapshot, refuse an active batch, unfinished paused item, confirmed record, or existing result evidence. Persist Queue and registry in one storage operation.
- Retain the reviewed attempt in the registry and permit a new normal reservation only after authorization. Keep the previous reviewed attempt when reserving/confirming the next attempt. No other registry or Queue entries are reset. A matching late confirmation arriving before the new reservation still wins over retry authorization.
- Start a new batch explicitly. Historical engine counters are unchanged. Old pending items must be verified manually on Mercari. No automatic retry of an uncertain submission.

- Validation: 109/109 Node tests (including six new manual retry tests) and one Chromium Dashboard integration passed. Offline simulated APIs; no actual listing or account verification performed.

# v3.3.18 — Source Price Export

- Use the stored numeric `sourcePrice` in the shared export row builder for both Export Excel and Copy Google Sheets. Missing/invalid values remain blank; never fall back to the listing price.
- Rename the workbook column D to Giá nguồn USD, and clarify export tooltips and missing-price feedback. Preserve the four-column order, plain IMAGE formulas, clipboard format, eligibility rules and all listing/Queue data.
- Validation: 103/103 Node tests and offline Chromium Excel/Google Sheets export integration passed. Actual Excel application and Google Sheets rendering not tested.

# v3.3.17 — Final Publish Readiness

- Re-check submission readiness with the existing bounded wait immediately before reserving the publish attempt. The earlier verified checkpoint is not enough for a live click.
- Recheck the genuine List control after scrolling; acknowledge and click in the same JavaScript turn, without the old delayed commit timer. No forced activation or alternate submit control.
- If final readiness or the explicit pre-click commit refuses, keep the same tab/item and pause, with read-only invalid-control hints (field identifier and validation reason) and the preflight state in the log.
- Never resend Publish or Save Draft through the content injection fallback when the acknowledgment is lost. Keep existing registry and uncertain-result reconciliation.
- No changes to page recovery, storage schema, mapping, shipping, research, export or permissions. Offline tests only: 102/102 Node tests and one targeted Chromium submission suite passed. The actual cause of a disabled Mercari List control on the user's account remains unverified.

# v3.3.16 — Mercari Tab Lifecycle

- Add shared `engine/tab-manager.js` for opening the canonical Create Listing URL and coordinating page readiness in both the worker and manual workspace.
- Treat missing URL/about:blank as pending navigation; require title/photo/description/price/template controls, Ships from ZIP and matching content runtime before gallery import. Wait for the document to load.
- Route tab-creation rejection and interrupted creation to a paused current item rather than the generic retry/skip path. Preserve known tab IDs and the three-reload budget across worker checkpoints.
- Unify page and content-version reload budget. Do not refresh an unknown, still-navigating, blocked, redirected or non-pristine page. Do not refresh a prepared form for manual Save Draft.
- Manual Prepare opens a fresh independent tab; manual navigation does not select the batch-owned tab. Keep existing submission safeguards, gap settings, data schemas and permissions.
- Validation: Node regression suite and offline Chromium Create Page / Submission Readiness. See validation report for exact results and limits.

# v3.3.15 — Create Listing page readiness

- Add a dedicated `mercari-listing/engine/page-readiness.js` guard for the worker-owned fresh `/sell/` tab before gallery import. A complete tab is not sufficient: require hydrated title/photo fields, Ships from and the exact mapped ZIP, with no existing form data.
- Detect visible 404/Not Found and temporary server errors through page heading/title when the form is absent. If a page cannot hydrate or reply, allow at most three ordinary reloads of the exact original Create Listing URL, with bounded waits and a persisted reload counter. Redirects, detected login/access restrictions, existing form data or incorrect ZIP stop instead.
- Keep the original tab and current item in a `page-loading` checkpoint when the page guard fails. After exhausting the budget, user recovery and Resume re-check the same page without further automatic reloads. No new upload, fill or submit until ready. No automatic reload added after gallery import or after submission.
- Preserve v3.3.14 action-button verification, duplicate protection, and existing handling of other errors. Manual Prepare keeps its existing guard. No new permissions or storage-key changes.
- Validation: 90/90 Node tests, including 7 page-readiness unit tests and additional worker recovery scenarios; offline Chromium Create Page and Submission Readiness suites passed. Live Mercari/Mimic not tested; HTTP status is not directly observed by the DOM classifier.

# v3.3.14 — Submission readiness and safe pause

- Separate Draft and Publish action-button preflight; wait up to 12 seconds for genuine readiness, retaining all field and photo checks.
- Pause and retain the same filled Mercari tab when the required control remains unavailable; explicit pre-click refusal also parks the form. Resume re-verifies without restarting the item or advancing the queue.
- Keep duplicate prevention and uncertain-submission reconciliation. No forced enabling, no alternate action, no retry after an uncertain irreversible submission.
- Add offline DOM/message-router and engine regression cases. No permission, schema, Mapping, Shipping, Research, export or image-processing change.

# v3.3.13 — Copy Google Sheets

- Add Copy Google Sheets (count) to the Listing workspace toolbar. Copy four columns as plain TSV, without headers, using =IMAGE("URL") directly; do not open or evaluate an Excel file. Keep Excel export available.
- Both exports use the same completed-item eligibility, persisted Queue snapshot, cover and link helpers, busy guards and feedback. No extra permissions, storage keys or remote requests. Clipboard denial opens a manual copy dialog; source titles are escaped and flattened to prevent formula injection or additional rows.

# v3.3.12 — Plain IMAGE formulas

- Write `IMAGE("URL")` directly into XLSX formula XML, without `_xlfn.`. Preserve the exact cover URL, existing long-literal handling, four columns, eligibility rules, and numeric selling price.
- No changes to Research, Listing Engine, database, or permissions. Plain IMAGE is intended for spreadsheet interoperability; actual formula evaluation depends on the importing application.

# v3.3.11 — Product Image URL formulas

- Export Product Image as an actual `=IMAGE("URL")` formula using the exact card preview URL. Use Excel's OOXML `_xlfn.IMAGE` encoding and request calculation when the workbook opens.
- Remove image fetching, JPEG encoding and embedded drawing/media from the export path. Missing URLs remain blank and are reported; no substitute image is invented.
- Preserve the four columns, source hyperlinks, numeric USD price, eligibility rules, filters, styling and storage. No changes to Listing Engine or marketplace data.
- Images are no longer available offline; rendering requires a compatible spreadsheet application and access to the original CDN.

# v3.3.10 — Clear workspace navigation

- Rename tabs to eBay Bulk Research, Manual Product Research and Mercari Auto Listing, with concise Vietnamese descriptions of their actual workflows.
- Keep the descriptions static and separate from dynamic counts. App Shell is the sole owner of navigation counts and mirrors the existing Manual total and Listing Queue count.
- Keep tab identifiers, persisted active view, storage schemas, permissions, US-only filtering and all research/listing behavior unchanged. Responsive navigation stacks on narrow windows.

# v3.3.9 — Mandatory US-only Bulk Research

- Filter eBay US search by `LH_PrefLoc=1`, then verify the listing-specific location from item HTML before collecting metrics/gallery.
- Isolate location policy in `bulk-research/location-policy.js`; reject missing, conflicting and non-US locations from usable results.
- Restrict Filter & Rank, exports, Gallery and Bulk Queue intake to verified US items. Preserve prior database records, require re-verification of legacy IDs, and do not alter existing Listing Queue or Manual Research.
- Keep all request pacing and HTTP 403/429 handling unchanged.

# Changelog

## 3.3.8 — Export completed listings to Excel

- Add Export Excel (count) to the Listing workspace toolbar. Export successful draft and confirmed live cards from the entire current Queue, independent of selection, filters, pagination, and current listing mode. Exclude pending or failed results.
- Produce a true XLSX with Product Link, Product Image, Mercari Title and Gia ban USD (Vietnamese column label). Use the same link and thumbnail as the card; embed one aspect-preserving preview per row, not a thumbnail formula. Include clickable source links, currency cells, frozen header and autofilter.
- Report unavailable images and retain their original image URL as a hyperlink when available. Export current stored card title and selling price, not historical marketplace values. Export before clearing the Queue.
- Isolate spreadsheet serialization in `mercari-listing/export/xlsx.js` and UI/data extraction in `mercari-listing/workspace/export-listings.js`. No new permissions, dependencies, storage keys, or listing changes.

## 3.3.7 — Exact Shipping carrier selection

- Fix USPS Media Mail selection when a New badge precedes the service name. Match `data-display-name` exactly, case-insensitively, with a conservative legacy text fallback.
- Scope carrier selection to the Shipping dialog and wait for the requested carrier, rather than the first rows to appear.
- Verify the current radio state and wait for enabled Save, rechecking the selection before the click. Stop on ambiguity, missing/disabled services, or unverified selection; no automatic substitution.
- Add the actual supplied carrier HTML to offline browser regression tests. Keep Shoebox handling, Mapping, storage, permissions, research and Queue behavior unchanged.

## 3.3.6 — Shipping layout compatibility

- Extract weight and carrier handling to `mercari-listing/content/shipping-class.js`.
- Support recognized weight-only modal without the obsolete Shoebox control, preserve legacy Yes handling, and explicitly verify the applicable layout in Publish preflight.
- Verify total weight (lb * 16 + oz), mapped carrier and modal closure. Keep recommendation buttons untouched and fail closed on unknown prompts or invalid carrier/weight.
- Add offline Chromium tests for the supplied weight page structure, simulated carrier screen and legacy/invalid cases. No schema, Mapping, permissions, research or Queue changes.

## 3.3.5 — Compact Manual Research UI

- Consolidate introduction and seven counters in a single overview; reduce vertical spacing and improve toolbar alignment.
- Highlight selected rows and active Queue actions; combine source and external link, preserving product links and full titles via hover.
- Keep table header visible during table scrolling, move page controls to footer and adapt filter layout to narrower windows.
- Distinguish success, warnings and errors; remove old Queue notices after external membership changes.
- Display a placeholder for failed thumbnails without modifying stored image URLs.
- No changes to data schema, permissions, capture, Mapping, Queue persistence or listing execution.

## 3.3.4 — Manual Queue Availability Fix

- Align Manual Queue staging with the existing worker and Listing workspace: allow local additions while paused, block running/stopping.
- Keep the old batch checkpoint and registry unchanged; no implicit Start or Resume.
- Display reasons for disabled Queue controls, including initialization, missing Mapping, storage sync, active engine, busy actions and conflicts.
- Notify Manual UI when clear/undo/add finishes, and refresh Queue status when the user clicks Refresh. Handle a missing engine snapshot as idle.
- Preserve the existing Mapping creation, source capture, storage schema, permissions and listing workflow.

## 3.3.3 — Independent Mapping Creation Fix

- Fix create mode incorrectly using the selected Mapping ID as an edit/rename target.
- Add a separate draft, Cancel, duplicate validation, contextual feedback and explicit Create action; preserve selected Mapping after creation.
- Add a serialized Mapping-only worker command that preserves existing raw profiles and never writes Queue or other storage keys.
- Update all Mapping selectors after successful creation. Preserve edit and manual listing workflow.
- No permission, database key, or schema change.

## 3.3.2 — Core Module Refactoring

- Decompose Bulk Research into 13 source sections; retain `dashboard.js` as deterministic runtime.
- Decompose Mercari Content into 13 source sections, including separate image fit/upload, size, payer, draft and publish verification; retain `mercari-content.js` injection runtime.
- All generated core bodies match v3.3.1 exactly apart from the version. Keep database, source readers, Queue repository, Mapping and persistent execution behavior.
- No new permissions, storage keys or scraping/listing actions.

## 3.3.1 — Listing Queue Optimization

- Split Listing Workspace into focused source modules, compiled into the existing `listing.js` entrypoint.
- Service Worker is the single serialized writer for Queue and atomic Queue/Mapping/undo updates. Reject stale snapshots and block UI writes during active batch. Guard Start against stale Queue and Mapping.
- Preserve source price on new Queue rows; keep existing price and source snapshots unchanged. Legacy missing source price is not guessed.
- Local readiness counters/filters, title length, image usage counts, ready selection, local Gallery refresh and real Gallery preflight before batch.
- Preserve image fit, source readers, storage keys, permissions, and original Engine execution steps.

## 3.3.0 — Manual Research & Modular Foundation

- Split the manual reader into common, Amazon price, Amazon script gallery, Amazon DOM gallery,
  Amazon orchestration/hydration, eBay reader, and capture dispatcher modules. A deterministic build
  retains the previous injected runtime path and API.
- Separate Manual JSON persistence from the capture message service. Keep the serialized single writer,
  schemaVersion 1, original storage key and old-gallery protection. Reuse the existing product-source
  image URL validator for storage and view models.
- Separate the dashboard workspace navigation and styles from the Manual Library; remember the last workspace.
- Add status filtering/counters and direct Mapping selection. Queue eligibility is independent of export/delete
  selection. Keep registry and Queue checks in the existing gateway. No confirmation popup for Queue additions.
- Guard Manual Queue actions when a batch is active/paused; keep source snapshots and existing duplicate keys.
- Move historical docs into docs/history. Keep all tests and add status/eligibility assertions.
- Synchronize version guards to 3.3.0; no new Chrome permissions, storage migration, or listing engine rewrite.

## Earlier releases

See `docs/history/` (original files retained).


## 3.4.0 — Shop Research phase 1
- Add isolated Shop Research tab, Chrome tab selection, incremental virtualized-list collector, per-shop data, detail reader, gallery size verification and full description.
- Price policy: strike-through first; otherwise current price. Preserve separate reference price, never treat it as source cost.
- Independent IndexedDB repository, filters, pagination, selection, gallery/description dialog, JSON export and staged handoff records. No Auto Listing queue/engine integration yet.
- Preserve baseline behavior and permissions; regenerate existing runtime bundles only for version consistency.
- Offline validation: 121 Node tests passed, two Chromium UI suites passed (shop mock and manual navigation), supplied HTML reader checks passed. No live Mercari/CDN/IndexedDB integration run.

## 3.4.1 — Smart Scan Completion
- Treat profile item count as advisory; remove matching-count early completion and mismatch-based partial status.
- Complete after five consecutive stable bottom checks with no new ID or visible loading indicators; persistent loading/invalid/empty states remain incomplete.
- Separate advisory count from actual scan progress; retain determinate detail-fetch progress.
- Preserve database schema and all other workflows; regenerate runtime versions.
- Add eight collector regression tests and extend Chromium shop UI/loader tests.

## 3.4.2 — Background Detail Reader
- Replace reusable detail tab with sequential public HTML fetch from dashboard; reuse inert DOM parser and exact item/seller identity checks.
- Stop on access restriction, challenge, unexpected redirect, timeout or server errors; handle 404/410 per item. Abort on pause, preserve checkpoints.
- Cache verified image URL pairs for 10 minutes; preserve original-size preference and observed fallback.
- No new permissions or DB schema migration; existing listing workflows unchanged.
- Offline validation: 138 Node tests passed; Chromium Shop Research UI and inert HTML reader tests passed. No live Mercari/CDN verification.
