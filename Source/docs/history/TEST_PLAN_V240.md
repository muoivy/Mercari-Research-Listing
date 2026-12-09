# Test Plan v2.4.0

1. Back up v2.3.0 extension folder and export DB. Replace files in same folder and reload without changing Chrome extension ID. Check eBay data and existing Queue persisted.
2. Add 3 eBay items to Queue. Confirm each shows correct thumbnail (or honest missing placeholder), title, eBay link, price, Mapping and state.
3. Edit first card inline, move it up/down, close/reopen Dashboard, confirm persisted.
4. Select 2 cards across different pages, bulk change Price and Mapping, confirm only selected items changed. Test Title search/replace and failure when Title would exceed 80 characters (no partial bulk write).
5. Confirm Gallery Downloader now populates `galleryImages`; Queue source must have verified gallery before running.
6. Set batch mode **Save Draft** and choose 1 item. Confirm ZIP/ShipFrom guard, gallery import, six fields, 3+ thumbnails and navigation to Drafts. Verify the draft manually and export JSON.
7. If authorized and compliant, choose ONLY ONE low-risk product and set **LIVE**, enter `PUBLISH 1`. Confirm UI starts click ONCE, and read seller inventory after the attempt. If URL pattern differs, batch must halt and log that URL (do not re-click).
8. Only after a single LIVE succeeds and the item is verified in seller inventory: try 2 items sequentially, delay 25–60 seconds, confirm order, progress, stop button and individual log evidence.
9. Test missing ShipsFrom on a clean form: only one reload. Test missing ShipsFrom after form has data: zero reload, fail closed.
10. Test empty gallery, mismatching ZIP, title >80, invalid price, wrong condition, insufficient images, button disabled and unknown publish result: each must halt and mark needs-review/unverified, never silently advance.
11. Keep Dashboard open during batch; close mid-run only in a controlled test. On reload, checkpoint should state interrupted, never auto-resume.
