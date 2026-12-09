# Build validation — v2.2.1

- Source: standalone v2.2.0 extension; v2.1.1 Unlimited Fetch and Both retained.
- Updated popup/dashboard/bridge/manifest version to 2.2.1.
- JavaScript syntax: Node `--check` passed for all .js files.
- Manifest JSON: parsed, MV3 `downloads` permission verified.
- Download destination: `eBay-Galleries/<ItemID>/<NN>.<ext>` relative to Chrome Downloads, created by Chrome downloads API.
- No ZIP download produced in album routine. Image files downloaded individually; 3 concurrent max; users may see Chrome multi-download prompts.
- Node integration tests: 8/8 groups PASS (cached gallery, 404 fallback, MIME/magic validation, HTTP 403, dedup, UI column, legacy ZIP compatibility, permissions). Tests use mock fetch and Chrome downloads.
- Browser limitation: live eBay item gallery and native Chrome Downloads folder behavior have not been verified in this environment. Chromium screenshot attempt was blocked by the runtime; no browser UI verification claim.
- Folder download checkpoint is stored per-item; a mid-item failure may leave partial files and re-running overwrites same filenames.
