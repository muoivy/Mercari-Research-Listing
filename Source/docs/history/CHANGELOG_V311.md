# v3.1.1 - T-Shirt Size detection repair

- Fix legacy `Tshirt` mapping missing `requiresSize`: exact observed template / category automatically requires Size.
- Always discover rendered Mercari Size after applying template, even if Mapping had `requiresSize:false`. Block publish when Size is present but unconfigured.
- Validate Size in pre-publish check based on actual visible DOM, including wrong/inconsistent Mapping.
- Persistent Runner verifies Size-capable content script v3.1.1, safe reloads a pristine old tab, fails closed rather than filling using old handler.
- Log `NICHE_SIZE_DISCOVERY`, required fields and requested option for diagnosis.
- Keep exact Regular/Tall/Big aria-label matching, no size guessing, no repeat Publish after uncertainty.
- Previously submitted listings are untouched; eBay DB and Published Registry remain unchanged.

**Testing**: JavaScript syntax, manifest/ZIP integrity, dynamic field tests with observed selector/option labels and regression assertions. Live Mercari posting not performed.
