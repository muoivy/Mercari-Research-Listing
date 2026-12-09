# Mercari Research & Listing v3.2.10

Amazon manual capture accepts both the existing `ul.desktop-media-mainView` and `ul.a-unordered-list.a-nostyle.a-horizontal.list.maintain-height` gallery layouts. The latter does not require the optional class `desktop-media-mainView`. The reader uses only `data-old-hires` from the selected gallery, not thumbnail URLs, video, metadata or image source fallbacks. If several incompatible galleries cannot be resolved, capture fails instead of saving guessed images.

Update in place: safely finish or stop active batches, copy the ZIP contents over the existing unpacked extension directory, Reload in chrome://extensions, then refresh the Dashboard and product pages. Do not remove or rename the existing installation. No storage or permission changes.

See CHANGELOG_V3210.md and README_V328.md for operational details. Independent extension, not an official Mercari extension.
