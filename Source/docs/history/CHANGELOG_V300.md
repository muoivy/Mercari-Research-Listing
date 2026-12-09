# v3.0.0 · Persistent Auto Listing

- Replaced dashboard-bound `runBatch()` with `MLT_ENGINE_START` → service-worker Durable Engine.
- Added `persistent-runner.js`, `chrome.alarms` permission, Chrome 120+ minimum.
- Dashboard closes/reloads without terminating the running batch; on startup/alarms engine re-reads durable state.
- One stage per worker event, bounded input/image/form-step timeouts, per-stage checkpoints and recovery with fresh form before irreversible submission.
- Exact-once attempt fence via existing Published Registry; canonical Mercari confirmation `/sell/confirmation/m.../` recognized; late confirmations reconciled automatically.
- Independent per-item failures and bounded pre-click retry; user-attention pause for login/CAPTCHA/site blocks; 3-unverified-submit ceiling.
- Auto-close successfully completed engine-owned tabs, preserve uncertain tabs for reconciliation.
- Default batch size changed 5 → 0 (all selected). Added Resume button, progress bar and counters.
- Dashboard now a read-only observer during active Engine; cannot Clear All/Edit while running.
- v2.5.2 Queue, Bulk Editor, Gallery eBay, Niche Mapping, Clear All/Undo and diagnostic export preserved.
- 11 VM tests, including 100-item simulated queue, pass. No real Mimic/Mercari publication certification.
