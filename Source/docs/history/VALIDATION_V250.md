# Validation v2.5.0

- **version:** 2.5.0
- **javascript_syntax:** PASS
- **manifest_version:** 3
- **html_unique_ids:** True
- **old_single_editor_removed:** True
- **mapping_tiles:** 4
- **bulk_price_auto_fixed_mode:** True
- **bulk_price_selected_and_all:** True
- **card_actions:** ['Prepare', 'Local Photos', 'Save Draft', 'Verify Draft']
- **publish_extra_confirm_dialogs:** False
- **automatic_preflight_preserved:** True
- **original_module_integrity:** PASS
- **browser_mock_dom:** PASS - selected 2/3 at 29.00; all 3 at 31.00; 10% increase to 34.10; invalid title aborted without mutation; direct editing persisted; live button no dialog; missing gallery halted
- **live_authenticated_mercari:** NOT TESTED in this environment
- **chromium_test_notes:** The extension page cannot be loaded at localhost/file URL under browser runtime policy, so the real HTML+CSS+listing.js were tested using browser.set_content() with mocked Chrome APIs and DB; this is DOM logic QA, not end-to-end live Mercari publishing.
