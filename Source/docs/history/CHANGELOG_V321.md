# v3.2.1 - Amazon Gallery Reader

- Fix early source selection: merge the current main-view slots, scoped thumbnail list and corroborated `colorImages.initial` metadata rather than stopping at the first mounted image.
- Keep cover first, preserve gallery order, deduplicate rendition URLs by decoded image ID and prefer observed higher-quality URLs. Read lazy attributes, dimension maps and picture srcset; exclude video/spin/recommendation content.
- Only add unseen embedded metadata photos if the cover and currently observed image IDs agree. Conflicting metadata is not merged. Read `2+`/`3+` as completeness hints, not as image URLs. Report low-resolution or incomplete gallery when detected. Do not invent higher-resolution URLs or execute page scripts.
- Amazon recapture cannot overwrite a stored gallery with fewer photos; same ASIN with more images updates in place. Shared JSON schema/key unchanged; eBay recapture behavior unchanged.
- Popup and manifest version updated. No Dashboard, eBay bulk, Mercari listing, or permissions changes.
- Offline validation: 49 Node tests; 9 new Amazon gallery browser groups, 7 existing manual reader, 2 popup, 3 CSP, 5 title/logging and 4 image-fit/logging groups. Live poster gallery HTML was not provided; the one-slot/overflow case is synthetic, not a live result.
