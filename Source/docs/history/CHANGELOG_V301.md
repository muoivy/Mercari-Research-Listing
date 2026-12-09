# v3.0.1 - eBay ITEM HTTP 403 handling

- Removed **global timed hold on HTTP 403**, including legacy 403 hold records from v3.0.0.
- `ERFB_FETCH_ITEM` HTTP 403: do not retry the refused item during the current batch; record `fetchStatus:403`, `metricsStatus:error`, timestamp and diagnostics, then finish that queue item and proceed to the next.
- Log `HTTP_403_NO_RETRY` and `ITEM_403_SKIPPED`; display success/403/other failure counts at batch finish.
- Search and Gallery HTTP 403 stop their current task without setting a timer-based global access hold.
- HTTP 429 rate-limit guard remains: stop current task and keep existing 5-minute 429 hold.
- No proxy switching, CAPTCHA bypass, header tricks or repeat request on 403.
- Mercari Persistent Runner, listing UI, IndexedDB name, and Published Registry unchanged.
