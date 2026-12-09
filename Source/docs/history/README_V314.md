# Upgrade guide — Mercari v3.1.4

- This is a direct patch of v3.1.3, not a new standalone application.
- Everything in eBay research, gallery, persistent queue, registry, and original seller ZIP preflight remains intact.
- T-Shirt Size: exact option aria-label, as before.
- Shoes Size: `#sellSizeId` + `li[data-testid="Size-option"]` text exactly matching one of the observed 29.
- Free Shipping Yes: `#sellShippingPayerId` → `[data-testid="FreeShippingYesButton"]` (NOT the `SelectShipping` label/carrier control).
- A single CDP session opens Size, DOM selects the exact option, React is verified, then debugger detaches. The CDP session must be allowed by Mimic; opening DevTools may block debugger attachment.
- CDP does not bypass security; it uses Chrome's debugger permission with its standard warning.
- Mapping's Free Shipping Yes is on by default; it means seller-paid shipping and can be disabled.
- Tests do not prove publish success; verify an actual one-item draft and only then use live mode.
