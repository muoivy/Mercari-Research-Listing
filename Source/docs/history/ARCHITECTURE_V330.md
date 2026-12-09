# Architecture — v3.3.0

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

## Scope and next steps

This release deliberately keeps the existing Bulk and listing runtime filenames, entrypoints and execution
logic rather than moving everything at once. Listing changes are limited to the Manual gateway, UI events,
and version guards. Queue writes are still managed by the legacy Listing/Engine architecture; cross-window
Queue mutation ownership has not been fully refactored. Queue editor, preflight validation UI and separate
source/listing price fields are candidates for v3.3.1, not changes made in v3.3.0. The broader Bulk and
Mercari form-module decomposition is deferred to v3.3.2. No new scraping or auto-listing behavior is added.
