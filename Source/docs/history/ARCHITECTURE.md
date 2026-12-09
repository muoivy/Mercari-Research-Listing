# v2.2.1 Gallery Folder Downloader — Architecture

- Search Collect: parser.js / bridge.js -> IndexedDB (db.js).
- Metrics fetch: bridge.js parses item HTML and conservatively collects gallery URLs.
- UI: dashboard.html / dashboard.js displays icon in column immediately preceding Price, Gallery scope/batch, checkpoint and logs.
- Gallery: gallery.js reads only cached listing gallery URLs or fetches item HTML without opening a tab; cross-checks canonical ID and excludes recommendation/sponsor regions.
- Images: fetches verified eBay CDN image bytes (s-l1600, 404 fallback s-l500), validates magic bytes; saves each image using chrome.downloads.download on extension Blob URL with relative filename `eBay-Galleries/<ItemID>/<NN>.<ext>`.
- Each Chrome download is awaited until complete; max three concurrent images per album; no ZIP and no full album buffer.
- Status: galleryDownloadFormat='folder', galleryFolderLastDownloadAt, galleryPartial, galleryFiles; existing IndexedDB schema unchanged; legacy ZIP flag is not proof that a folder exists.
- Safe stop: abort fetch/download on stop or 403/429; preserve per-item queue checkpoint, no auto-bypass; user resumes explicitly.
- Chrome Downloads does not permit arbitrary absolute paths. Default is under the browser's configured Downloads directory; users may change destination in Chrome Settings.
