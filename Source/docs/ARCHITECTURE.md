# Architecture — v3.3.2

## Boundaries

| Layer | Modules | Contract |
|---|---|---|
| App shell | app/app-shell.js, app/app-shell.css | Workspace selection, navigation counters, separate UI preference |
| Popup | popup.html, popup.js, manual-research/popup-capture.js | User-initiated capture and JSON export |
| Capture service | manual-research/capture-service.js | Validate active product tab and sender, inject reader, delegate persistence |
| Reader modules | manual-research/readers/ | Pure/read-only DOM data extraction, fallback hydration only after GET PRODUCT |
| Manual repository | manual-research/manual-repository.js | Single serialized writer for Manual JSON, normalize, upsert, delete, export |
| Manual view model | manual-research/manual-library.js | Read-only parsing, filtering, statistics, status and eligibility |
| Manual UI | manual-research/manual-dashboard.js, manual-dashboard.css | Render table/gallery, user controls, storage subscriptions, invoke Queue gateway |
| Shared product contract | product-source.js | Source identity, verified URL validator, independent gallery snapshot |
| Bulk Research | dashboard.js, db.js, bridge.js, parser.js, gallery.js | Existing Collect/Fetch/Gallery/Filter flow and IndexedDB |
| Listing gateway | listing.js (ERFB_LISTING_QUEUE) | addManual(keys, {mappingId}), mappingOptions(), currentMapping(), ready() |
| Listing engine | persistent-runner.js, mercari-background.js, mercari-content.js, mercari-native-input.js, niche-fields.js | Existing Queue execution, mapping, image fit, draft/publish, registry |

## Reader module dependencies

```
readers/common.js
  +-- amazon/amazon-price.js
  +-- amazon/dom-gallery.js
  |      +-- amazon/script-gallery.js (uses DOM evidence to verify script)
  +-- amazon/amazon-reader.js (combines price/script/DOM and fallback hydration)
  +-- ebay-reader.js (uses existing ERFB_GALLERY)
  +-- index.js (dispatcher)
          |
          +--> tools/build.mjs --> product-reader.js (generated injection runtime)
```

The factories encapsulate dependencies and are concatenated in dependency order into a private closure.
The public `ERFB_MANUAL_READER` API and injection path stay unchanged. The embedded gallery parser remains
non-evaluating; images are source-verified, and existing high-resolution and variant logic is preserved.
The manifest is the build source of truth for the generated reader version. The build checks version guards
of the existing runtime entrypoints, which remain separate for compatibility.

## Persistence and data ownership

`manual_research_products` (schemaVersion 1), the Bulk IndexedDB, `erfb_mercari_queue_v1`,
`erfb_mercari_publish_registry_v1`, mappings, and other legacy keys retain their old formats and IDs.
Manual mutations are serialized in the worker; the Dashboard does not write the Manual product database.
Manual and Bulk products use one Queue gateway. Queue keeps its own verified gallery snapshot so deleting
Manual entries cannot erase queued images. The Manual repository and Manual view model share the existing
`product-source.js` validator; eBay image path validation now matches the Queue snapshot validator.
Stored raw records are not migrated or erased by the view model. The existing maximum of 40 Manual capture
images and 12 Queue images is unchanged.

Only the new UI key `mrl.activeView` is added, in dashboard localStorage (not product data).

## Listing Workspace and persistence

- `mercari-listing/workspace/`: session, queue persistence client integration, registry, Queue service, Mapping, Queue view/editor, form adapter, validator, single listing, title rules, bulk editor, batch controller, logs and bindings.
- `mercari-listing/queue/queue-contract.js`: canonical snapshot comparison and copy (object key order independent). `queue-client.js`: Dashboard message gateway. `queue-repository.js`: only service worker writes Queue. The worker serializes commits and Engine patches, reads current storage inside the task and rejects stale snapshots. Guarded atomic Mapping and undo writes. Worker Start and Resume use the same serialized task chain. No new Web Locks dependency.
- `tools/runtime-bundles.json` defines ordered private lexical source sections. These share state and dependencies inside the existing IIFE, not independent ES modules. Build produces exact existing runtime paths for compatibility. Runtime source must be regenerated with `node tools/build.mjs` after editing.
- Preserve all keys, IDs and existing price values. New Queue entries have additive `sourcePrice`. `price` continues to be the listing price.
- Readiness is local; the worker retains live form verification and registry fences. No direct marketplace changes were tested. Bulk and Mercari Content decomposition is implemented below.

## Bulk and Content source sections (v3.3.2)

`bulk-research/`: session, connection, request-control, rank, database-view, task-lifecycle, collect-service, metrics-service, gallery-service, filter-rank, table-view, exports, bindings.

`mercari-listing/content/`: session, dom-tools, form-fields, dynamic-size, shipping-payer, form-dispatch, draft-verifier, form-runner, photo-panel, image-fit, image-upload, publish-verifier, message-router.

These are ordered private lexical sections, not separately loaded ES modules. This deliberately retains exact legacy closure boundaries, function hoisting, state and message/injection paths. `tools/runtime-bundles.json` specifies the order. Build regenerates four runtime files. `node tools/build.mjs --check` checks generated files against their authoritative sources. The shared Queue service and Manual Repository remain genuine separate runtime APIs. No new database or engine.

## v3.3.3 — Independent Mapping creation

`workspace/mapping.js` owns creation/edit UI state. `workspace/bindings.js` routes add, cancel and save. The `MRL_MAPPING_CREATE` command in `queue-client.js` and `queue-repository.js` uses the same serialized worker lock as Queue edits and Engine Start, but writes only `erfb_mercari_mappings_v1`. It checks the expected saved Mapping snapshot, profile validity, duplicate/reserved IDs, and engine state. Old profiles are copied without normalization when creating a new one. `fillMappingPicker()` preserves the selected saved profile and the pending creation form during external Mapping updates. Successful creation refreshes the Manual and Listing selectors without applying the new profile to Queue. Existing edit/rename continues through the prior guarded Queue/Mapping commit path.


## v3.3.16 — Shared Create Listing lifecycle

`engine/tab-manager.js` is loaded after `engine/page-readiness.js` in both the service worker and Dashboard. It owns the canonical sell URL open operation, bounded read-only content probes, and the shared readiness interface. The page guard handles transient navigation, required DOM fields, ZIP, pristine state and content version, with one reload budget. The worker owns persistent `open-pending`, `create-inflight`, `page-loading` and `tab-ready` checkpoints. `workspace/form-adapter.js` adapts the same API for manual Prepare and non-reloading Save Draft checks. Neither shared module can publish or save drafts; irreversible actions and registry reconciliation remain in the existing runner and content handlers.
