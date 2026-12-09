# v3.1.3 — Mercari Size browser-native fallback

Install by unpacking ZIP and replacing files inside the SAME existing unpacked extension folder (not a new folder); then Reload at chrome://extensions. Preserve the extension ID and Queue/Registry. Backup first.

**Important permission**: This release needs the Chrome `debugger` permission. This is a powerful browser permission and Chrome may warn about the ability to debug browser tabs. The extension code only calls the debugger for Size input/option clicks in a Mercari /sell/ tab when normal DOM clicks cannot open or commit Size, then detaches immediately. Chrome DevTools or Multilogin debugging sessions can conflict. If attachment fails the item remains unposted and a clear diagnostic is logged. Native click is not a guarantee of site compatibility.

Test with one T-Shirt first. Set precise Size in Queue and actual Ships from ZIP / shipping weight. For logs look at NICHE_SIZE_OPEN_ATTEMPT, NICHE_SIZE_OPEN_NATIVE_RETRY, NICHE_SIZE_NATIVE_CLICK, NICHE_SIZE_OPTIONS, NICHE_SIZE_OPTION_NATIVE_RETRY, NICHE_SIZE_VERIFIED. Verify on Mercari itself. No forced publish without Size validation. Don't open DevTools while the click is running.

The prior manual log selected the Size but did not capture final Publish confirmation. Further live test is needed.
