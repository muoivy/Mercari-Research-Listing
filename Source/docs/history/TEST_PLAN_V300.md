# Live acceptance plan v3.0.0

Test only in authorized Mercari account and with listings/photos owned or licensed for resale.

1. Upgrade same unpacked extension path and check that old eBay products, Queue, Mapping and Published Registry are present.
2. Choose 1 sample listing, mode **Save Draft**: fill/gallery/ZIP check, draft navigation and Queue update. Export JSON logs.
3. Choose 1 sample listing, mode **PUBLISH LIVE**: exactly one List click, URL `https://www.mercari.com/sell/confirmation/m.../`, live link recorded, Queue state `published-confirmed`.
4. Close Dashboard while an item is in photos/form stage; check engine finishes from service worker with Dashboard reopened.
5. Force service-worker restart **before** List, check fresh form/recovery and no mixed photos. Never force restart during live irreversible request on production until safety accepted.
6. Pause while filling a form, Resume and check exactly one publication attempt.
7. Add the same eBay item ID after successful publication: it must be skipped by registry even after Clear All Queue.
8. Simulate a CDN image timeout before List; retry once, then `needs-review`, proceed to next eligible item.
9. Verify when login/CAPTCHA/account verification is required, engine goes `paused-attention` and does not attempt bypass.
10. Trial 3, 10, 30 then 100 listings ONLY after each smaller batch produces matching confirmed item counts and no unexpected unverified attempts. Record success and review counts.

**Stop criteria**: wrong ZIP, wrong category or shipping, mismatched title/price, photos not stable, duplicate, challenge/429, unexplained blank pages, any click/publish uncertainty. Never retry a List click without authoritative outcome. For unknown submit, preserve pending registry and evidence tab.
