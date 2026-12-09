# Mercari Research & Listing v3.3.1

Listing Queue Optimization. Baseline: v3.3.0.

## Install or update (Chrome MV3)

Extract the archive. Back up your data using the existing export buttons before updating.
Finish or stop any active listing/research batch. To preserve the extension identity and local data,
copy the contents over the existing unpacked extension directory, keep its path unchanged, and
reload it in `chrome://extensions`. Refresh marketplace tabs. Do not remove and reinstall the extension.
For a new installation, use Load unpacked and select the folder containing `manifest.json`.

The archive contains the ready-to-load runtime, source modules, offline regression tests and historical docs.
No Node.js, build step, or additional extension permissions are required to install the supplied archive.

## Manual Research

- GET PRODUCT captures into the same internal JSON (`manual_research_products`, schemaVersion 1).
- Filter by source, title/ID, price, or listing state.
- Choose a Mapping from the existing saved Listing mappings directly in the Manual Library.
- Add one or several eligible products to the shared Queue. Already queued, published, pending-confirmation,
  and missing-gallery entries cannot be added again. Selection for deletion and export remains independent.
- Additions are disabled while the engine has an active or paused batch. Review listing title, price,
  mapping, item details, and images before running an explicit Draft/Publish action. Only use images and
  information you are authorized to use for goods you own; follow applicable marketplace rules.
- The dashboard remembers the last workspace using a separate UI-only localStorage preference.

## Listing Queue

- `sourcePrice` is captured only when a new product enters Queue; the existing `price` remains the editable Mercari listing price. Legacy records without a known original source price show an em dash. No price migration or recalculation.
- Readiness indicators, title counter (80 characters), used/available image counts, ready selection, and readiness filters. Choose Draft or Publish in the existing Engine section. Bulk Gallery counts can be refreshed locally with the new button; the actual source gallery is checked before scheduling a batch. Prepare with local photos remains supported.
- Queue client delegates mutations to the single service-worker repository; worker status updates use the same serialized writer. Stale Queue/Mapping snapshots are rejected with a reload instruction. The first successful writer wins; unsaved conflicting edits are not automatically merged. Clear/undo and Mapping edits are atomic with the Queue. A stale Start is rejected. Existing storage keys and engine snapshots remain compatible.
- Preflight skips invalid, published, or unresolved entries before scheduling. It does not guarantee a live form will pass; all original live validation and user-initiated listing requirements remain.

## Develop

The editable product reader modules are under `manual-research/readers/`; Listing Workspace modules are under `mercari-listing/workspace/`. After editing them,
run `node tools/build.mjs` (Node 18+). This deterministically regenerates the injected `manual-research/product-reader.js` and `listing.js` runtimes without installing dependencies or fetching network resources.
Do not edit generated runtimes directly. `node tools/build.mjs --check` detects stale bundles and version drift.
For future releases, align the legacy runtime version guards with `manifest.json` before building.

Run `node --test tests/*.test.cjs` for Node regressions. Browser tests use Python Playwright and installed Chromium
(`CHROMIUM_PATH` may override `/usr/bin/chromium`). Run `python tests/manual-queue-browser.py` or any other
`tests/*-browser.py` file. They exercise local fixtures and mocked Chrome APIs; they do not publish live listings.

See [Architecture](docs/ARCHITECTURE.md), [Changelog](CHANGELOG.md), and [Validation](docs/validation/RESULTS.md).
Historical release documentation is preserved under `docs/history/`.
