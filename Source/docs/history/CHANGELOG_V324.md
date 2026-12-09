# v3.2.4 - Amazon Gallery Root and Diagnostic Fix

- Scope video/spin exclusions to the current gallery slot. v3.2.3 used an unbounded `closest(nonPhoto)` that also matched gallery ancestors. A wrapper named `gallery-with-video` or `gallery-with-spinner` caused the exact one-image fallback on both supplied HTML fixtures. These wrapper names were simulated; their presence on the live page has not been confirmed.
- Ignore empty gallery roots and prefer the visible gallery with the current landing image; avoid combining conflicting active galleries. Duplicate hidden cover roots and empty scoped roots also reproduced the one-image fallback in v3.2.3.
- Add Amazon-only diagnostic counts for roots, photo slots, high-resolution attributes, missing slots, thumbnails, metadata, reader result and saved image count. Check the injected reader version against the extension manifest. Persist the most recent diagnostic separately from the schema-version-1 product database; do not put diagnostic fields into the exported product JSON.
- Validate the saved image array by reading it back from storage. Use a timestamped JSON export filename to distinguish exports from previous captures on the same day.
- Preserve original Amazon image URLs, gallery order, deduplication, selected-product validation, Title and Price readers, eBay Research and Listing Engine. No permission changes. Manual Research Dashboard is not included.

## Validation
- v3.2.3: both user gallery fixtures produced 1 image with the simulated video/spinner ancestor, duplicate hidden cover or empty scoped root. The same fixtures without those wrappers returned 5 and 7 images.
- v3.2.4: all those wrapper cases now return the exact 5 and 7 high-resolution URLs in order, with diagnostics. Existing lazy-DIV and video exclusion cases still pass.
- Node.js: 50/50 tests pass. All 8 existing Chromium fixture/mock test scripts pass (photo-fit suite passed on a separate run after timing out during concurrent execution).
- New Chromium flow test: real HTML DOM plus production reader, service and popup, with mocked Chrome APIs; one-photo frame record expands to 5, beans adds 7, both arrays appear exactly in the exported JSON. No live network requests.
- Attempt to exercise the installed extension action in the container Chromium timed out waiting for the extension Service Worker. Actual toolbar popup, activeTab grant and live Amazon DOM in the user's browser remain unverified. No claim that the specific simulated wrappers are present on the live page.
