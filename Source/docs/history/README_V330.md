# Mercari Research & Listing v3.3.0

Manual Research & Modular Foundation. Baseline: v3.2.13.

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

## Develop

The editable product reader modules are under `manual-research/readers/`. After editing one of them,
run `node tools/build.mjs` (Node 18+). This deterministically regenerates the single injected
`manual-research/product-reader.js` runtime without installing dependencies or fetching network resources.
Do not edit that generated runtime directly. `node tools/build.mjs --check` detects stale bundles and version drift.
For future releases, align the legacy runtime version guards with `manifest.json` before building.

Run `node --test tests/*.test.cjs` for Node regressions. Browser tests use Python Playwright and installed Chromium
(`CHROMIUM_PATH` may override `/usr/bin/chromium`). Run `python tests/manual-queue-browser.py` or any other
`tests/*-browser.py` file. They exercise local fixtures and mocked Chrome APIs; they do not publish live listings.

See [Architecture](docs/ARCHITECTURE.md), [Changelog](CHANGELOG.md), and [Validation](docs/validation/RESULTS.md).
Historical release documentation is preserved under `docs/history/`.
