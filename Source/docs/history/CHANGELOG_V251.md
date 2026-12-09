# v2.5.1 — Mercari Confirmation + Independent Duplicate Guard

## Fix confirmed from real user evidence

Mercari's real successful publishing path is:
`https://www.mercari.com/sell/confirmation/m79013627359/`

On the confirmation page, the user-observed DOM includes:
`[data-testid="ConfirmationContainer"]`,
`[data-testid="ListingConfHeader"]` = `Listing completed`,
`[data-testid="LiveListingLink"]` with `/us/item/m79013627359/`.

Previous releases waited only for `/us/item/m.../`, producing a **false failure** after a successful Mercari List action.

The runner now:

1. Recognizes `/sell/confirmation/m<ID>/` **or** `/us/item/m<ID>/` on the `www.mercari.com` host, with exact path matching.
2. Logs optional confirmation DOM evidence (header, matching LiveListingLink), but a slow-loading DOM does not cause a duplicate click when the canonical success URL is already present.
3. Derives the live URL, persists Mercari ID and the source eBay Item ID, marks `published-confirmed`, and proceeds to the next selected item after the configured inter-item gap.
4. Does **not** run a second full listing-page audit after the confirmation page.

## New durable anti-duplicate registry

Storage key: `erfb_mercari_publish_registry_v1`, independent from `erfb_mercari_queue_v1`.

- Source identity: exact eBay Item ID.
- Before the one-time List click: atomically reserve the ID with an attempt token using the extension background service worker.
- On confirmation URL: commit `confirmed`, Mercari ID, live URL, confirmation URL, timestamp, and evidence.
- If the result is ambiguous: keep the `pending` reservation. Never automatically retry.
- If the content script rejects the command **before** scheduling the click: release the reservation into `aborted-before-click` so an explicitly re-run test can proceed.
- Selected items already confirmed, or with unresolved pending attempts, are automatically skipped before starting a new batch. The runner continues with other eligible items in that batch.
- Re-adding a previously confirmed eBay Item ID skips it even after the Queue card was removed.
- Legacy v2.5.0 `publish-unverified` entries with the canonical confirmation URL in `lastError` are automatically migrated to `published-confirmed` and the independent registry at dashboard initialization.
- New pending attempts can recover their confirmation if the same browser tab remains on the confirmation page after an interruption.
- Queue cards display the Mercari live link, and the toolbar shows the number of confirmed IDs and unresolved attempts. Export JSON includes the registry snapshot.

## Preserved

All eBay research, ID collection, Fetch Item, gallery downloader, Niche Mapping, visual product card editor, bulk prices, media transfer, ZIP guard, paced single-tab sequential List/Draft, and logs.

## Not claimed

No live account/Mimic run performed by this build. Confirmation URL recognition and duplicate prevention were validated with deterministic mock tests. Same-title products from *different* eBay Item IDs are not automatically considered duplicates, as this may be a legitimate distinct product/variant.
