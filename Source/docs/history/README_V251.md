# eBay + Mercari Listing Queue v2.5.1

## Install preserving previous IndexedDB and Queue

1. Export a copy of your research data and the Mercari JSON log.
2. Make a backup of the v2.5.0 extension directory.
3. Extract the v2.5.1 ZIP.
4. Copy the **contents** of its `ebay-mercari-v2.5.1` folder into the **same extension directory path** currently used by Chrome/Mimic for v2.5.0. Do not install as a separate extension if you want the same extension ID and IndexedDB.
5. Visit `chrome://extensions`, click **Reload** on the existing extension, and reopen Dashboard.

## Existing false-error listing recovery

For eBay `377627124704`, your previous error ended with:
`https://www.mercari.com/sell/confirmation/m79013627359/`

If the v2.5.0 Queue still contains this item with state `publish-unverified` and its `lastError` containing that link, v2.5.1 will automatically:

- recognize the valid confirmation URL,
- write eBay `377627124704` → Mercari `m79013627359` into `erfb_mercari_publish_registry_v1`,
- show `Đã đăng ✓` and the canonical live item link,
- skip this item on future Publish LIVE runs.

Do **not** manually re-publish this same source item to test the fix. Verify the existing item through the live link.

## Publish LIVE sequence

1. Select unpublished Queue cards.
2. Set PUBLISH LIVE and click Start (no second confirmation).
3. Each eBay ID is reserved in the independent registry before List.
4. Mercari form is populated and verified before List; native List clicked at most once.
5. Upon `/sell/confirmation/m<ID>/`, the runner records the source ID, Mercari ID and live URL, then waits the configured gap and opens the next Create Listing form.
6. Confirmed or ambiguous items cannot be published a second time automatically. The batch can skip such items and continue with eligible ones.

## Log signals

- `PUBLISH_REGISTRY_RECONCILED` — recovered v2.5.0 item or synced Queue to ledger.
- `PUBLISH_PENDING_CONFIRMATION_RECOVERED` — resumed known confirmation after interrupted run.
- `BATCH_DUPLICATES_SKIPPED` — source items already confirmed/pending/uncertain.
- `BATCH_LIVE_PUBLISH_REQUESTED` — one-time List request (not success yet).
- `BATCH_PUBLISH_CONFIRMED` — valid Mercari confirmation/item URL; contains `ebayItemId`, `mercariId`, `confirmationUrl`, `liveUrl`, and `domConfirmed`.
- `BATCH_NEXT_CREATE_FORM` — next item after completed publication and inter-item delay.
- `BATCH_HALTED` — ambiguous result or real error; no repeat click.

The **Mercari JSON Log** export now includes `publishedRegistry`. Do not delete the extension's local data unless you have backups; the registry is what provides durable duplicate protection.

## Boundaries

- Duplicate blocking is by exact source eBay Item ID. Same product listed under two different eBay IDs is not automatically inferred to be a duplicate.
- Confirmation URL means a completed native Mercari publishing flow. This version does not audit final public listing contents.
- Keep the Mimic browser and Dashboard open throughout the sequential run.
- Respect selling limits, intellectual-property rights, and original product condition/shipping information. Browser background delays are not bypassed.
