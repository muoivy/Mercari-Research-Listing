# Bulk Research Engine v3.2.5

Update the existing unpacked extension folder in place, reload it at chrome://extensions, refresh the Amazon product page, then click GET PRODUCT. Check the Popup reader version and the number of images read/saved, then Download JSON again. Do not remove the installed extension if preserving local data matters.

Expected capture is based solely on observed `data-old-hires` attributes within the primary `ul.desktop-media-mainView` gallery. No thumbnails or embedded gallery scripts. A page without this markup may not be capturable; missing slots are reported, not filled from other sources. Existing one-image records are updated by successful recapture. Existing protection prevents a smaller gallery from replacing a previously saved larger one.

See CHANGELOG_V325.md for scope and validation.
