# v3.2.13 - Manual Queue without confirmation

- Remove the confirmation dialog for single and selected Manual Research Queue additions.
- Retain deletion confirmation, duplicate checks, registry protection, and saved gallery snapshots.
- Do not mark image-use authorization in newly queued records. The existing explicit Prepare/Start action is the authorization boundary, with an inline notice in the Listing workspace. The runner still checks the authorization field in its launch payload.
- Synchronize runtime version checks to 3.2.13. No changes to Amazon/eBay capture algorithms, JSON schema, permissions, or persistent runner logic except the version string.
- Validation: 56/56 Node tests; five targeted Chromium suites passed (manual-queue, manual-dashboard, manual-popup, manual-gallery-flow, amazon-script-gallery). The manual Queue integration test checks no confirm calls, no implicit engine start, correct Gallery snapshots, deletion confirmation, old data preservation, and explicit Draft start with the edited title and manual images. Marketplace actions are simulated; no live listings created. Other Chromium suites were not rerun in this release.
