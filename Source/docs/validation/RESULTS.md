# Validation — v3.3.17

Baseline: v3.3.16 ZIP.

- Node regression: 102/102 passed (`node --test tests/*.test.cjs`). The persistent-runner test file also exercises multiple scenarios inside one test process, including fresh precommit refusal, resume, and a lost submission acknowledgment.
- Chromium targeted submission-readiness: passed on an offline fixture, including required-field diagnostics, disabled controls, and one-click/duplicate prevention. No marketplace network or real publish.
- Generated runtime integrity: `node tools/build.mjs --check` passed. JavaScript syntax checked. The real reason a particular Mercari form disables its List control cannot be inferred from the Queue card alone.
- Other Chromium suites and real Mercari/Mimic were not run in this release. Form readiness remains dependent on the marketplace's actual validation. No automatic reload after a filled form or uncertain submission.

Logs: `v3.3.17-node-tests.log`, `v3.3.17-browser-tests.log`.
