# v3 architecture

```
Dashboard (listing.js)  --MLT_ENGINE_START/STOP/RESUME-->  Chrome MV3 service worker
 (Product cards, edits,                                                |
 selected queue & status)                           persistent-runner.js + alarms
                                                                  |
                          chrome.storage.local ENGINE_KEY (stage/lease/index/attempt)
                                                                  |
     IndexedDB ERFB_DB gallery  --->  Mercari content script in owned same-profile tab
                                               (preflight -> photos -> form -> List)
                                                                  |
                             Published Registry reserve -> confirm (immutable ID lock)
```

**Storage keys**: `erfb_mercari_engine_v300` (engine state plus immutable batch item snapshots); legacy compatible `erfb_mercari_batch_v240` (summary); `erfb_mercari_queue_v1` (editable Queue and states); `erfb_mercari_publish_registry_v1` (independent deduplication); `mlt_events` (bounded diagnostics).

**Restart semantics**: pre-submit `*-inflight` stage always returns to fresh blank form; only two attempts maximum. `submission-pending` never repeats a POST/UI List action; checks registry first, examines old tab URL and waits for confirmation, then parks unresolved tabs. Errors that require human input pause. Invalid item-specific errors are recorded so other eligible items can proceed.

**Worker lifetime**: Chrome MV3 service worker can suspend ~30s idle and limits long events ~5min. `chrome.alarms` (30s watchdog + stage alarm) and local durable checkpoints re-enter after suspension. One big loop in the Dashboard has been removed; each stage runs in its own worker activation. Stages still depend on site/network timing and do not bypass browser- or platform-level restrictions.

**Operational limitations**: `chrome.storage.local` snapshots are not a transactional external job database; there is still a risk of interruption between an irreversible external action and observing confirmation. Registry intentionally leaves these attempts locked. Crash/restart and 100-item mocked run were tested via VM, not on live Mercari/Mimic.
