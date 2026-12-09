# v3.1.3 — Browser-native Size click fallback

Based on the real `Mercari_SIZE_DEBUG_1794381596454.json` trace:
- Physical pointer/mouse events (isTrusted=true) opened T-Shirt size dropdown. A subsequent scripted input.click() did not reopen the dropdown after XL had been selected. This does **not** establish that a scripted click on an empty input always fails.
- Trigger SIZE input, then choose the exact `aria-label` option, then verify the React input value and closed dropdown.
- Keep DOM clicks as the first attempt, but if they fail to open/commit, use tightly-scoped `chrome.debugger` `Input.dispatchMouseEvent` mouse click at verified DOM element coordinates.
- Require Chrome `debugger` permission (broad permission; read the warning on install). Native click is limited by code to www.mercari.com/sell/ Size input/allowlisted option, and is immediately detached.
- Do not attempt if Chrome DevTools or another debugger prevents attachment: fail and report `NICHE_SIZE_NATIVE_UNAVAILABLE`, no Publish.
- Existing anti-duplicate Published Registry, strict shipping ZIP, 403 skip and 429 rate limit handling unchanged.
- Real-world Mimic/Mercari test is pending; automated tests are mocked.
