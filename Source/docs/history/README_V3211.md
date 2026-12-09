# Mercari Research & Listing v3.2.11

Amazon GET PRODUCT now uses the thumbnail rail to identify expected photos and populate missing lazy main-view slots. Only original `data-old-hires` URLs from the verified main gallery are saved. Do not convert thumbnail suffixes: thumbnail image IDs can differ from the main-view image IDs. The supplied Kindle sample has seven photo positions and a separate hidden swatch preview that is excluded.

Update by copying the files into the existing extension directory, reloading the extension, and refreshing the Amazon tab. Keep the same extension installation and storage keys. Press GET PRODUCT and inspect Download JSON. If Amazon does not honor synthetic hover events, the popup reports missing photos; hover the remaining thumbnails manually and try again. The existing record is preserved on a failed capture. Layouts without a recognized photo-thumbnail rail retain the previous main-view reader.

See CHANGELOG_V3211.md for validation and limitations. This release does not change Bulk Research or the listing workflow.
