# v3.0.0 Validation (2026-11-11)

## PASS: static, archive and mocked worker
- All extension JavaScript parsed by `node --check`.
- Manifest MV3 version 3.0.0, alarms permission, Chrome 120 minimum and service worker imports validated.
- Dashboard HTML parsed: 122 unique IDs, no duplicate ID; Start, Stop, Resume and Engine progress controls exist.
- eBay baseline modules `parser.js`, `bridge.js`, `gallery.js`, `db.js`, `dashboard.js` and original Mercari DOM script `mercari-content.js` byte-identical to v2.5.2.
- `node tests/persistent-runner.test.cjs`: 11 PASS. Cases: canonical Confirmation, durable duplicate registry, pre-submit retry, unknown submitted outcome without duplicate List, restart recovery, late Confirmation recovery, Stop/Resume, 100-item mock batch, account challenge pause, invalid item isolation and concurrent Start serialization.
- Mocked 100-item queue drained completely with 100 distinct Mercari result IDs, 100 registry records, zero duplicate List requests. **All outcomes simulated**; no real Mercari account was used.

## UNVERIFIED / real integration constraints
- Live Mimic + Mercari publication with 100 listings: **NOT TESTED**.
- Custom extension loading was blocked/unsupported in available sandboxed Chromium build, so no end-to-end Chrome extension integration run in this environment. Syntax checks and simulated Chrome APIs do not replace a real browser load.
- Chrome alarms, local storage persistence, React hydration, DOM photo transfer, Mercari login and real network behavior must be verified in the user's installed profile.
- No throughput or reliability percentage is guaranteed by 100 mocked listings.

## Acceptance sequence
Follow `TEST_PLAN_V300.md`: 1 draft, 1 live publish, 3-listing mixed batch, dashboard close/reopen, pre-click worker restart, login/stop conditions, 10 and 30, then 100 with matching registry and no duplicates.
