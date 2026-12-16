# M16 — Retries, notifications, and scheduled execution

**Status:** In progress. Case retries and checkpoints work during plan
execution, including replacement when the page closes or Chromium disconnects.
Date variables resolve during CLI plan execution and can be authored in the
editor. Date recovery and ZIP round trips have focused automated coverage.
Case-level IFTTT notifications are implemented with local-receiver tests, and
the editor can configure them. The owner verified live delivery from the dev
container. The owner reported successful manually started Windows tasks under
both Task Scheduler logon modes and confirmed that a timed trigger worked while
signed out. Executable packaging and broader manual editor verification remain
outstanding.

## Objective

Enable Stagehand plans to run reliably as scheduled, unattended browser
automations. Provide configurable Case retries and checkpoints, per-attempt
notifications, date calculation and formatting, and a Windows execution path.
Continue the unfinished [M12 editor work](M12-variables-data-sets-and-shared-steps.md)
after this prioritised milestone work.

## Prerequisites and current foundation

- The CLI runs JSON plans and portable ZIP bundles through Chromium and returns
  exit codes. It currently requires Node.js, project dependencies, and a
  Playwright-compatible browser installation.
- Cases run sequentially in isolated browser sessions; steps within a Case
  share its session. Plan execution retries failures while the session remains
  open. If its page closes or Chromium disconnects, a remaining retry creates
  a replacement session and starts the Case from the beginning.
- Environment-backed values and Fill, Click, and CSS-locator support can be
  used for sign-in. Browser authentication is maintained within a session;
  persisted authentication state is not part of the agreed scope.
- The schema accepts `settings.retryCount` as the maximum number of additional
  attempts, defaulting to zero, and `retryCheckpoint` steps within Cases and
  shared groups. The editor authors the Case retry count and checkpoints in
  Cases and shared groups.
- [ATR-028](../Backlog/epics/E04-cli/stories/ATR-028.md) covers externally
  scheduled execution and remains proposed.

## Decisions made

- Retry assertion failures and browser/action errors immediately, using one
  Case-wide limit that does not reset at checkpoints.
- Checkpoints are separate movable steps. Multiple checkpoints are allowed,
  including within shared-step groups. Retry from the most recently reached
  checkpoint, or from the beginning if none has been reached.
- Reuse the existing authenticated session where possible. If the session is
  lost, start a new session and retry from the Case beginning within the same
  limit.
- Use optional Case-level IFTTT settings to send a notification after each
  attempt with Case ID, attempt number, and outcome. Delivery failures are
  reported separately and do not change the Case outcome.
- Add a Date variable with a static calendar date or Today as its base, a
  signed day offset, a default format, and exact-match locale format overrides.
  Provide common format choices and a custom format option in the editor.
  Today is the runner machine's local calendar date, captured once per plan
  run. A 29-day offset and `MM/dd/yyyy` are a concrete example.

## Work items and proposed PR slices

1. **Retry contract:** Define Case retry count and checkpoint shapes, preserve
   checkpoint identity through shared-step expansion, and reject unsupported
   execution before browser startup. This slice is implemented; its schema,
   runner, CLI, and integration tests passed in the development container for
   the earlier contract slice.
2. **Retry execution:** Implement the agreed Case-wide retry limit, checkpoint
   handling, and session reuse/replacement. Define cancellation, cleanup,
   error handling, attempt results, and protections against repeating an
   already successful side effect. The runner now retries in an open session
   and records attempt boundaries. Closed-page and disconnected-browser retries
   now replace the session. Further result semantics and broader end-to-end
   browser verification remain outstanding. Update
   the execution policy deliberately.
   The development-container checks for this slice passed 196 runner tests,
   26 result-model tests, 13 CLI tests, and two Phase 1 integration tests; a
   subsequently added focused regression test passed separately. These runner
   retry tests use browser doubles, not a real browser.
   For the session-replacement slice, the development-container runner suite
   passed 203 tests. The CLI's 13 tests and both Phase 1 integration tests passed
   before the final scan-loss adjustment; the final runner suite covers that
   adjustment. The CLI's local Chromium check now exercises a failed assertion
   and shared checkpoint through the CLI, including reuse of a synthetic
   session cookie, and deliberately closes a real page to verify runner session
   replacement and cleanup. This controlled test does
   not simulate a Chromium process crash. All three CLI browser tests and three
   package-boundary checks passed in the development container as the `node`
   user. The CLI browser check is configured in GitHub Actions; its remote
   execution has not yet been verified for this change.
3. **Editor authoring:** Add Case retry settings and movable checkpoint steps,
   including shared-group authoring, with appropriate validation and recovery.
   The editor supports the Case retry count and checkpoint cards in Cases and
   shared groups. Shared-group calls remain limited to one level.
   The development-container web unit suite passed 111 tests, the production
   build passed with a Vite bundle-size warning, and all seven browser tests
   passed using Bootstrap modal doubles. A subsequent focused browser test
   covered additional invalid counts, and a focused localization test checked
   the retry labels in English and French. The browser flow covered a dirty-form
   navigation prompt, checkpoint actions, ZIP export, and draft recovery.
   A manual review using the actual Bootstrap dialogs remains outstanding.
   The shared-group checkpoint slice passed 113 web unit tests, the production
   build, and seven browser tests in the development container; the build
   reported a Vite bundle-size warning and the browser tests use Bootstrap
   modal doubles. The browser flow covers group checkpoint actions, Case
   references and previews, draft recovery, and ZIP export. Unit coverage
   checks draft copying and ZIP export/import with a shared checkpoint.
4. **Date values:** The schemas accept typed Date
   definitions at plan, case, data-set, and step scope, with calendar-date,
   offset, format, and locale validation. Preparation resolves Date references
   using one local run date and the effective locale. The editor accepts valid
   ZIP imports containing Date variables. The standalone
   `resolveDateValue` helper accepts a caller-supplied date, offset, format,
   locale, and format overrides and is used during variable preparation. Its
   initial format syntax accepts `yyyy`, `MM`, and `dd` with spaces and
   `/`, `.`, `,`, or `-` separators. The editor offers those formats and a
   custom option; additional tokens and separators remain an open decision. The development-
   container checks passed 87 plan-schema tests and 114 web tests, the runner-
   core build, and the web production build. The web build reported a Vite
   bundle-size warning. End-to-end scheduled execution still needs
   implementation and verification.
   The Date execution slice passed 90 plan-schema tests, 205 runner-core
   tests, 13 CLI tests, four CLI browser tests, and two Phase 1 integration
   tests in the development container. The new Chromium check fills and asserts a synthetic, localized
   static Date value on a local page; it does not verify scheduled execution.
   The editor draft foundation copies and saves typed Date definitions and
   independent locale maps. The editor can create and edit Date variables,
   preview values, and manage localized formats. Date ZIP import now uses the
   usual shared validation and replacement confirmation.
   The development-container editor checks passed 117 web unit tests, eight
   browser tests, and the production build. The Date browser test covers
   creation, field validation, unapplied-change confirmation, Apply, a localized
   format override, and the card preview; it uses Bootstrap modal doubles.
   The build reported a Vite bundle-size warning. Manual review with the real
   Bootstrap dialogs in both interface languages remains outstanding.
   Focused tests cover reactive recovery and ZIP round trips for Date definitions
   across plan, Case, data-set, and step scopes. A browser check imports,
   restores, exports, and re-imports a synthetic Date bundle using modal doubles.
   The development-container checks passed 119 web unit tests, nine browser
   tests, and the production build; the build reported a Vite bundle-size
   warning. The owner reported that import and export worked as expected. The
   browser tests do not replace manual review with real dialogs in both
   interface languages.
5. **Outcome notifications:** Case settings can name an IFTTT event and an
   environment variable holding its key. Plan execution posts each completed
   attempt's Case ID, number, and outcome using IFTTT's three-value trigger.
   Delivery failures produce a warning without changing the Case outcome. The
   request has a five-second timeout and does not follow redirects. Tests use a
   local HTTP receiver and synthetic keys. The owner subsequently reported a
   passing dev-container CLI run and a live phone notification, and reported a
   passing run with accessibility scanning enabled against the project's site.
   The editor's Case Notifications panel authors the event and the
   key's environment-variable name, with local validation and Apply. A feature
   preference can hide the panel without deleting its configuration. Keys must
   not appear in plans, source control, diagnostics, results, or persisted
   editor state. The editor slice passed 122 web unit tests, type-check, and a
   focused browser test in the development container. A production build also
   passed before the final unsaved-form visibility adjustment; the browser test
   and type-check passed after it. The browser test uses Bootstrap modal doubles and covers feature visibility,
   validation, recovery, and ZIP export/import. Real-dialog manual verification
   in both interface languages remains outstanding. The build reported Vite's
   bundle-size warning.
   Development-container checks passed 91 plan-schema tests, 213 runner tests,
   26 result-model tests, 14 CLI tests, 120 web tests, and two Phase 1 integration
   tests. The runner checks include retry notifications, delivery failures,
   accessibility outcomes, Case-session setup errors, timing, and secret handling.
6. **Windows execution:** Document and verify noninteractive scheduling,
   working directory, environment, browser availability, output, and exit
   codes. Investigate Node.js single-executable application packaging, including
   Playwright runtime dependencies and browser binaries. The CLI README now
   provides a direct Node-based Task Scheduler action and prerequisites. The
   owner reported Windows Chromium installation, a passing CLI run, and manually
   started tasks under their Windows account in both logged-on-only and
   run-whether-logged-on-or-not modes. Both tasks returned `0x0` and delivered
   a live IFTTT notification. The owner also confirmed that a timed trigger
   worked while signed out. The owner subsequently reported that a manually
   started task wrote a result file with a numbered filename while preserving
   the existing result. A missing Windows workspace dependency initially caused
   Node to exit before the CLI started; reinstalling the Windows dependencies
   and rebuilding restored the run. Sharing one `node_modules` directory with a
   Linux dev container can disrupt the Windows installation.
   A Windows Node 26.12.1 single-executable probe generated an executable from
   the built CLI entry point, but it failed before help because `./cli.js` was
   not embedded. Packaging the module graph and Playwright runtime assets needs
   further work. A follow-up Windows prototype bundled the Stagehand code but
   loaded Playwright and axe externally from the checkout. It displayed help,
   ran a synthetic local Chromium plan and an accessibility scan, and produced
   a result validated by result-model. The owner reported that a previous
   isolated prototype ran a real plan, wrote a result, and delivered an IFTTT
   notification. A follow-up build script pins Rolldown, checks and copies the
   external browser packages and notices to a fresh folder, and generated an
   isolated Windows package. A local Chromium and accessibility run passed and
   wrote a validated result. The owner subsequently reported that manually
   started package tasks under both logon modes returned `0x0`, delivered IFTTT
   notifications, and wrote result files. The build now lives under the CLI's
   Windows packaging folder, writes fresh ignored artifacts, includes the Node
   runtime licence and project notices, and refuses missing or misplaced
   sidecars even when an ancestor package is available. In an isolated Windows
   checkout, both `npm ci --ignore-scripts` and a normal `npm ci`, the full
   package build, sidecar and licence regression, and packaged Chromium ZIP and
   accessibility test passed. The 14 CLI tests and three package-boundary
   checks passed after the first install. The owner subsequently reported a
   successful isolated run of the revised package and a manually started Task
   Scheduler run with `0x0`, IFTTT notification, and a result file. The owner
   deferred the timed signed-out check to avoid interrupting other processes.
   Another machine and broader redistribution review remain outstanding;
   Chromium is installed separately.
7. **End-to-end verification:** Exercise a synthetic local workflow with
   authentication, date values, retry checkpoints, notifications, and the
   selected Windows scheduling path. Record observed results and limitations.

## Additional requested capabilities

The owner requested the following capabilities before returning to the wider
editor plan. Their contract and interaction details need decisions and
verification except where an implemented slice is identified below.

- **Clock-time wait:** A Before/After wait asynchronously waits until
  a specified clock time. Authors choose machine-local time or the Plan's
  configured time zone, defaulting to machine-local. Selecting Plan time
  without a configured Plan time zone is a configuration error. If the time has passed,
  authors choose immediate continuation or the following day, defaulting to
  immediate continuation. Cancellation interrupts this and other Wait types.
  The initial transition policy chooses the earlier repeated time and moves a
  skipped time forward by the gap; configurable transition handling is deferred
  to [TE-023](../Backlog/technical-enablers/te-023-clock-time-transition-options.md).
  An asynchronous wait must not block the Node event loop; it does not by
  itself introduce parallel Case execution. Intentional clock waiting does not
  count toward the active Case limit. The editor now authors clock-time Waits
  in Before and After lists, including on shared Steps, with a dedicated dialog,
  card, and applied Wait form. Its Plan-zone selection requires a configured
  Plan time zone. The owner reported all requested tests passed; a separate
  real-dialog bilingual visual review remains outstanding.
- **Human-readable names:** Add names to Plans and Cases alongside their IDs,
  including editor authoring, display, validation, recovery, and portable ZIP
  round trips. The first slice adds optional non-empty names; the editor falls
  back to the ID when a name is absent. IDs remain required and continue to
  identify the documents. The editor applies each name in its Plan or Case
  Default form. The Windows schema suite passed 92 tests; the dev-container
  editor passed 123 unit tests, 11 browser tests using modal doubles, type-check,
  and the production build, which reported Vite's bundle-size warning. The
  browser checks cover Apply, gates, recovery, ZIP export/import, and clearing
  names. A real-dialog bilingual visual review remains outstanding.
- **Descriptions:** Allow authors to describe Plans, Cases, Steps, and Waits.
  The first slice adds optional plain-text Plan and Case descriptions to the
  schema and the editor's Default forms, preserving them through recovery and
  portable ZIP round trips. Empty or whitespace-only editor input clears the
  optional description. The development-container checks passed 93 schema
  tests, 123 web unit tests, 11 browser tests using modal doubles, web
  type-check, and the production build; the build reported Vite's bundle-size
  warning. Real-dialog visual review remains outstanding. A subsequent slice
  adds Step descriptions, including shared Steps and retry checkpoints. The
  development-container checks passed 94 schema tests, 123 web unit tests,
  11 browser tests with modal doubles, and the web production build, which
  reported Vite's bundle-size warning. Manual review remains outstanding.
  The current editor requires a non-blank description when creating every Step,
  including shared references and checkpoints, and places its independently
  applied form above the Step accordion. Existing v1 documents without Step
  descriptions require updates before validation or execution. The Case page
  offers icon-only quick-add controls; the Plan page counts affected Cases and
  marks their cards when their Steps need attention. The owner reports the
  requested tests passed for this slice.
  A later editor slice places Case ID, name, description, and retry count
  above independently expandable Steps, Accessibility, Notifications, Browser,
  and Overrides sections. The editor requires a non-blank name and description
  when applying that form; the Case schema still permits their omission. Step
  accordion sections now start collapsed. The owner reports the tests passed.
  The Plan page now places its name, description, and visible locale above
  independently expandable Cases, Shared Steps, Variables, Accessibility,
  Browser, and Overrides sections. Applying the Plan form requires a non-blank
  name and description; the Plan schema still permits their omission. The owner
  reports the tests passed; the reported web build produced a chunk-size warning.
  Before adding Wait descriptions, the owner requested shared Wait types and
  editor boundaries be refactored. The schema now exports
  named Wait types; the editor has separate drafts, creation dialogs, and
  detail pages. The owner reported all requested checks passed. The refactor
  now preserves original Wait-list entries and indexes during edits and shows
  unsupported entries read-only. The owner reported all requested tests passed
  after correcting a browser-test locator. Locator Waits now support Label,
  CSS, and XPath as well as Role/Accessible-name in the editor. The owner
  reported all requested tests passed for the CSS, XPath, and Label slices.
  Locator Waits now have separate CSS, XPath, Role, and Label chooser options,
  authored Wait types and schema definitions, and editor drafts, dialogs,
  details, and pages. Cards use distinct watermarks. The existing `waitFor` JSON
  shape is retained, while the former aggregate `LocatorWait` TypeScript export
  is removed. The owner reported all requested tests passed for this refactor;
  bilingual real-dialog and visual review remains outstanding. Individual
  authored locator types live under the schema package's `src/locators`,
  and the self-contained Case schema has a separate shared definition for each
  variant. The owner reported all requested checks passed for this refactor.
  Click, Fill, Type, Select option, Assert text, Assert HTML, and Assert value
  Step targets and their cards now support
  Role/Accessible-name, CSS, XPath, and Label. The owner reported all requested
  tests passed for each slice; manual recovery and bilingual reviews remain
  outstanding. The selector-plus-text implementation is described below. Delay,
  Locator, and Page-state Waits now accept optional descriptions edited on
  their respective Wait pages. The owner reported all tests passed; schema
  checks cover all three types and browser coverage exercises descriptions in
  a shared group and ZIP export after cloning the parent Step. Manual review
  and a separate Wait-description recovery walkthrough remain outstanding.
- **Selector plus text:** Combine a CSS or XPath locator with an optional
  `innerText` condition. The agreed initial behaviour compares normalized
  whitespace exactly and case-sensitively, then requires exactly one match.
  HTML matching is out of scope. The contract and runner now support this for
  Step targets and Locator Waits. The editor can now create and edit the
  condition on CSS and XPath Locator Waits and Click, Fill, Type, Select option,
  Assert text, Assert HTML, and Assert value Steps, with validation and card
  summaries. Unsupported conditioned targets retain their read-only
  safeguard. The owner reported all tests passed for these authoring slices; the earlier runner
  tests passed after the real-browser ambiguity failure was corrected. The
  Windows package bridge was updated; a Windows-specific package build and
  browser check were not reported for this slice.

### Step locator authoring and follow-up

Keep each existing authored Step model and the shared locator types in the plan
schema; do not split Step models by locator. Keep the current Step JSON shape.
The Click creation dialog now offers Role, Label, CSS, and XPath as visible
choices, defaulting to Role and remembering the author's last choice locally.
The preference does not change plan data or execution. Its Step page presents
Description, Before waits, Locator, After waits, and feature-controlled Overrides
as accordion sections. Locator links from a read-only card to a dedicated Locator
page. That page switches locator type, clears the former local fields, validates
the replacement, and applies it explicitly; unapplied changes are protected by
the navigation gate. Description and Overrides have separate Apply actions.
Fill now uses the same creation choices and remembered preference. Its Step
page separates Description, Before waits, Locator, Value, After waits, and
feature-controlled Overrides into accordion sections; Value supports literal
and variable-backed input. Its dedicated Locator page supports Case and
shared-Step routes. Wait cards share the Case and Step responsive grid. The
owner approved the layout and reported tests passed; the specific checks were
not listed. Type now uses the same pattern, with Text in place of Value and a
dedicated Locator page for Case and shared-Step routes. The owner reported that
tests passed after the Type slice; individual counts were not supplied. Verify
recovery, shared-Step routes, both interface languages, and dirty forms, then
consider extending the pattern to other Step types.

Break remaining work into focused PR slices after the behaviour decisions are made.
The full M16 integration workflow should also exercise the agreed capabilities.

The contract was prioritised first; the order of later slices is proposed.
Each implementation slice includes appropriate tests, documentation, and
self-review. Use synthetic targets and a local notification receiver for
verification.

## Deliverables and completion evidence

- The shared contract and editor can express retry limits and checkpoints;
  runner and CLI tests demonstrate the agreed retry and session behaviours.
- Attempt outcomes and notification handling have documented semantics and
  verified results without exposing protected values.
- Date calculation and formatting have documented behaviour and focused tests.
- A synthetic workflow is executed using the documented Windows scheduling
  approach, with browser availability, environment, output, and exit codes
  verified. Any packaging limitations are recorded.
- Documentation, learning materials, and remaining decisions reflect the
  implemented capabilities and actual verification evidence.

## Open decisions

- Should results include source-level checkpoint identity beyond the current
  expanded step indexes and attempt boundaries? What other session-loss modes
  need detection, and how should partially completed side effects be handled?
- Which custom format tokens and separators should be supported beyond the
  standalone helper's initial subset?
- Should a later notification feature also support explicit notification steps
  or payload fields beyond the initial Case ID, attempt number, and outcome?
- Which Windows scheduling configurations will be supported? The owner
  verified a timed signed-out run of the repository-based CLI; the revised
  package's timed signed-out run is deferred.
- Must a distributable executable include a browser? The experimental folder
  works with separately installed Chromium; wider packaging and redistribution
  remain to be verified.

## Estimate and learning references

No effort estimate has been agreed; estimate individual slices after their
outstanding design decisions are resolved. The existing [CLI usage course](../../Learning%20Plan/Apps/cli-usage/README.md),
[plan-schema course](../../Learning%20Plan/Packages/plan-schema/README.md), and
[runner-core course](../../Learning%20Plan/Packages/runner-core/README.md)
will evolve with this milestone.

## Technical references

- [Node.js single-executable applications](https://nodejs.org/download/release/v26.8.1/docs/api/single-executable-applications.html)
- [Playwright browser installation](https://playwright.dev/docs/browsers)
- [IFTTT Webhooks service FAQ](https://help.ifttt.com/hc/en-us/articles/115010230347-Webhooks-service-FAQ)
