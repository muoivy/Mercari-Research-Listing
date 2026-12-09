# v3.3.0 validation

- Node.js: 57 tests passed, 0 failed.
- Chromium offline: 14 existing integration suites passed, including the expanded Manual Queue test.
- Manual Queue: direct independent Mapping, status filter and counters, disable duplicate/confirmed entries,
  block while paused, preserve JSON/Queue snapshot on delete, draft message and old user-edited queue preserved.
- Dashboard: desktop (1500px) and narrower (900px) screenshot inspection; filters wrap and the table scrolls.
- Navigation preference write was checked with simulated localStorage. Real unpacked extension reload persistence
  was not tested in a live Chrome profile. An initial test navigation to a mock HTTPS origin was blocked by the
  environment, so the final passing test uses the local DOM and mocked storage instead.
- Amazon: script gallery, DOM gallery, lazy slots, thumbnail hydration, prices, capture-to-JSON regressions passed.
- Existing title editing, shipping/size handling, engine tests and photo fit regressions passed.
- No live marketplace login, live upload, or real publication was performed. No performance benchmark at very large
  database sizes or real multi-window Queue writer test was performed.

See node-tests.log and browser-tests.log for recorded offline test output.
