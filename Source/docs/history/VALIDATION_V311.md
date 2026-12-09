# v3.1.1 validation - T-Shirt Size repair

- Full `node --check` on all JavaScript: PASS.
- Regression suite `node --test tests/*.test.cjs`: PASS, including Persistent Runner (13 scenarios), 403/429 handling, legacy Tshirt mapping inference, exact Regular/Tall XL selection via **actual `stepDynamicSize` code** in a mock DOM, and missing Size rejection.
- Manifest version and Mercari content script order verified.
- `background.js` imports niche-fields before persistent-runner, allowing runtime validation.
- Size discovery always runs in the `all` action after template, even for legacy mappings missing the requiresSize flag.
- Before Publish, a visible Size input without an exact verified value causes a prepublish failure, not a List click.
- Worker version check prevents older Mercari content scripts from silently skipping Size.

Not verified: actual T-Shirt listing on Mercari in the user's Multilogin Mimic profile. This release is prepared for live, small-scope validation with JSON logs; no automatic repeat posting after uncertainty.
