# v3.1.2 - Mercari T-Shirt Size fix from real DOM trace

Install by replacing files in the SAME unpacked extension directory (back up first), then reload extension at chrome://extensions. Reload any pristine Mercari /sell/ tab before use. Do not reload a form with unsaved user data.

**Important ZIP check**: The verified user manual trace reports `ShipsFrom=60636`; built-in Poster/T-Shirt profiles previously default to `64093`. If your actual Ships from is 60636, edit the selected mapping Expected Ships From to 60636 before running. Never alter the real ship-from address just to pass preflight. If your actual origin differs, use that correct ZIP. Mismatched ZIP prevents template/Size steps intentionally.

In Listing Queue set T-Shirt · Men / Tshirt, configure correct weight and shipping, and choose an exact Size group and size (e.g. `Regular XL (46-48)`). Start 1 item and inspect exported JSON log. Expect `TEMPLATE_APPLIED`, `NICHE_SIZE_HYDRATED`, `NICHE_SIZE_DISCOVERY`, `NICHE_SIZE_OPTIONS`, `NICHE_SIZE_VERIFIED`, then `PUBLISH_PREFLIGHT`. A Size error causes stop before Publish, not a substitute Size.

Actual manual log proves the form input becomes XL (46-48) and stays through shipping. It does NOT include a List click or confirmation. This release has only automated tests against DOM mocks plus real-trace assertions; actual Mimic publish needs one-item validation.
