# Stagehand CLI

CSS and XPath locators can include an `innerText` condition, for example
`{ "css": ".booking", "innerText": "Available" }`. The runner compares
the element's actual `innerText` exactly and case-sensitively after trimming
and collapsing whitespace, then requires exactly one matching element. The
same condition works in Locator Waits. HTML-based locator conditions are not supported. The
web editor can author the condition in Locator Waits and Click, Fill, Type,
Select option, Assert text, Assert HTML, and Assert value Steps. Unsupported conditioned targets retain their read-only safeguard.

The runner accepts clock-time Waits in Step Before/After lists. For example,
`{ "waitUntil": "09:30", "timeZone": "plan", "past": "nextDay" }`
uses the Plan's configured browser time zone and waits until the next day if
today's time has passed. Omitting `timeZone` uses the machine's local zone;
omitting `past` continues immediately if the time has passed. A Plan-time
Wait without a configured Plan time zone reports a configuration error.
For clock changes, repeated times use the earlier occurrence and skipped times
move forward by the gap. Cancellation interrupts Waits. The editor does not
yet author clock-time Waits.

The CLI loads a version 1 JSON plan and its referenced case files, or a portable
editor ZIP bundle, validates them, and runs the cases sequentially in Playwright Chromium. It uses
the plan's locale, browser, timeout, accessibility, variables, and shared-step
settings, plus case settings and default data sets. Environment-variable
references are resolved from the process environment during preparation.

Date variables can use a static date or Today, a signed day offset, and a
format with optional exact-locale format overrides. Today is the machine's
local calendar date captured once per run, including retries. The web editor
can author them and import valid ZIP bundles containing them;
see the [plan schema reference](../../packages/plan-schema/README.md) for the
JSON shape and supported format tokens.

Case retry counts and checkpoints support retries in the existing open browser
session. The Case result includes individual attempts when retries are
configured. If the page is closed or Chromium is disconnected after a failed
attempt, a remaining retry starts from the Case beginning in a replacement session. A cleanup or session
setup failure stops the Case with an operational error.

An optional Case `settings.notifications.ifttt` object sends an IFTTT
notification after each completed attempt:

```json
{
  "settings": {
    "notifications": {
      "ifttt": { "event": "stagehand_attempt", "keyEnv": "IFTTT_WEBHOOK_KEY" }
    }
  }
}
```

Set the named environment variable in the CLI process; the plan contains only
its name. The standard IFTTT Webhooks trigger receives the Case ID, one-based
attempt number, and attempt outcome as `value1`, `value2`, and `value3`.
The runner posts to IFTTT with a five-second timeout and does not follow
redirects. Missing keys, unsuccessful responses, and network failures produce a
safe warning without changing the Case outcome or triggering another attempt.
An initial Case-session setup failure is reported as attempt 1 with an `error`
outcome. A run-wide browser startup failure occurs before any Case starts and
does not produce a Case notification.
In the web editor, enable the Notifications feature and use the Case
Notifications panel to author these settings. See the [IFTTT Webhooks FAQ](https://help.ifttt.com/hc/en-us/articles/115010230347-Webhooks-service-FAQ).

From the repository root, build the CLI and install the Playwright browser:

```sh
npm run build --workspace @stagehand/cli
npx playwright install chromium
```

The Stagehand dev-container image includes Chromium's Linux system libraries;
rebuild an older container to pick them up. For the current container without
a rebuild, install them with `npx playwright install-deps chromium` using
administrator privileges. Run a JSON plan or an editor-exported ZIP:

```sh
node apps/cli/dist/main.js run /path/to/plan.json
node apps/cli/dist/main.js run /path/to/plan.stagehand.zip
node apps/cli/dist/main.js run /path/to/plan.stagehand.zip --output /path/to/result.json
```

Use `node apps/cli/dist/main.js --help` for usage. The command prints a
non-blocking authorization and side-effects warning, per-case outcomes, and a
run summary. Environment references store names rather than secret values in
the plan; resolved protected values are redacted from supported diagnostics.
Do not put secrets in literal plan fields, identifiers, or file paths.
The loader validates referenced file paths before browser startup. Missing
Chromium binaries or Linux libraries produce setup guidance without printing
raw browser output.

| Exit code | Meaning |
| --- | --- |
| `0` | Passed, or help displayed. |
| `1` | Completed with test failures. |
| `2` | Cancelled. |
| `3` | Invalid arguments, plan, or preparation prevented execution. |
| `4` | Operational error prevented completion. |

Ctrl+C requests cancellation and interrupts an active Wait promptly. Other
active browser actions are not forcibly interrupted, and completed actions are
not undone. With `--output`, completed passing and failing runs write a
validated JSON result. Existing files are preserved: the CLI tries names such
as `result (1).json` and prints the path it actually wrote. The parent directory
must already exist. Invalid input, preflight errors, cancellation, and
operational failures do not produce a result file in this initial slice. A
result creation or write failure exits with code `4`. Further command options
and data-set selection are later slices. Production-target identification and
production-specific acknowledgement remain deferred to [TE-019](../../Planning/Backlog/technical-enablers/te-019-production-target-identification-and-warning.md).

## Windows Task Scheduler

The owner reported successful manually started Task Scheduler runs under their
Windows account in both logged-on-only and run-whether-logged-on-or-not modes.
Both returned `0x0` and delivered an IFTTT notification. The owner also
confirmed that a timed trigger worked while signed out.

This repository-based setup uses the current Node-based CLI; it is not a packaged
single executable. Install the pinned Node.js/npm versions, the repository
dependencies, and Playwright Chromium on Windows for the account that will run
the task. A dev-container installation and its browser cache do not supply the
Windows installation. Build from the Windows checkout and first run the plan
successfully in an ordinary Windows terminal under that account.

Create a Task Scheduler action with these fields, substituting absolute paths:

| Field | Example |
| --- | --- |
| Program/script | `C:\Program Files\nodejs\node.exe` |
| Add arguments | `"C:\stagehand\apps\cli\dist\main.js" run "C:\stagehand\plans\synthetic.zip" --output "C:\stagehand\results\result.json"` |
| Start in | `C:\stagehand` |

The output directory must already exist and be writable. Existing result
files are preserved with numbered names. A result is written only for completed
passing or failing runs; inspect Task Scheduler's last-run result and the CLI
exit codes above for other outcomes. The direct action does not capture console
output. Use an appropriate logging wrapper if console diagnostics are needed;
protect its output because plans and target evidence may contain sensitive data.

Set the plan's required environment variables, including any IFTTT key, in a
way available to the scheduled Windows account. A variable exported only in a
dev-container or interactive terminal is not automatically available to a
scheduled task. Use an approved secret-injection method; do not put keys in
the task arguments, plan, or source-controlled files. Verify the task account's
permissions, working directory, environment, network, and browser cache before
unattended use. Playwright normally stores Windows browser binaries under
`%USERPROFILE%\AppData\Local\ms-playwright`; a shared browser location requires
the same `PLAYWRIGHT_BROWSERS_PATH` at installation and execution.

References: [Microsoft Task Scheduler actions](https://learn.microsoft.com/powershell/module/scheduledtasks/new-scheduledtaskaction),
[Playwright browser installation](https://playwright.dev/docs/browsers), and
[Node.js single-executable applications](https://nodejs.org/api/single-executable-applications.html).
Node's single-executable support does not by itself establish how to package
Stagehand's Playwright dependencies and browser binaries; that investigation is
separate from this direct Node setup.

An initial Windows investigation with Node 26.12.1 generated an executable by
embedding the built CLI entry point directly. The executable failed before
displaying help because its relative `./cli.js` import was not embedded. A
working package therefore needs a deliberate module and asset strategy. In
particular, the CLI, shared workspaces, Playwright, axe, and their runtime
assets must be verified together; Chromium remains a separate installation in
the current setup. This probe does not establish a working packaged CLI.

An experimental follow-up bundles the Stagehand CLI and shared workspaces into
one Node single-executable entry point and assembles a folder with the pinned
Playwright, axe, and runtime dependencies. The folder includes project and
third-party notices. With Windows Node 26.12.1, an isolated copy displayed help,
ran a synthetic local Chromium plan with an accessibility scan, and wrote a
result that passed result-model validation. The owner also reported a previous
isolated prototype passed a real plan and delivered an IFTTT notification.
The owner subsequently reported that the assembled package ran from Task
Scheduler under both account logon modes, returned `0x0`, delivered IFTTT
notifications, and wrote result files. The package task was started manually;
a timed signed-out package run and use on another machine have not been
verified. Chromium remains a separate installation.

To build an experimental Windows x64 package from the repository root:

```powershell
npm.cmd run build:windows-package --workspace @stagehand/cli
```

The script prints a fresh `artifacts/windows-x64/stagehand-.../package` folder
for each build, containing `stagehand.exe`, sidecar dependencies, the Node
runtime's licence, and the project and third-party notices.
Copy that entire folder, not just the executable. The script requires the
specified installed runtime package versions and checks their dependency
metadata before copying them. Rolldown is an explicit pinned CLI development
dependency. Its generated-import bridge is intentionally checked and may need
revision when dependencies change. The executable checks that each required
sidecar resolves inside its own package before loading it, rejecting a missing
dependency even if an ancestor has a copy. An isolated Windows checkout passed
both `npm ci --ignore-scripts` and a normal `npm ci`, followed by the package
build, sidecar and licence tests, and a packaged Chromium ZIP run with
accessibility scanning and a validated result. The owner subsequently reported
that the revised package ran successfully from an isolated folder and from a
manually started Task Scheduler task, delivered IFTTT notifications, and wrote
result files.
Output is ignored local build material, not a supported release or installer;
further redistribution review, Chromium installation on another machine, and
a timed signed-out run of the revised package remain outstanding. The owner
deferred the signed-out check to avoid interrupting other processes.

With the pinned Windows x64 Node version and installed Chromium, run the
focused package checks from the repository root:

```powershell
npm.cmd run test:windows-package --workspace @stagehand/cli
npm.cmd run test:windows-package:browser --workspace @stagehand/cli
```

The result records each started step's zero-based position in the expanded
execution order, outcome, and duration, including the step that stops execution.
Step duration includes its waits and automatic accessibility assessment.
Unstarted steps are absent; source-level shared-step identity is not yet part
of the result format. A successful step can still have an accessibility
finding that causes the case to fail under its configured policy. Case outcomes,
diagnostics, accessibility findings, and
soft assertion failures are also recorded. Treat result files as potentially
sensitive and manage their access and retention appropriately.

Run the focused checks and, after installing Chromium, the local-page browser
check from the repository root:

```sh
npm test --workspace @stagehand/cli
npm run test:browser --workspace @stagehand/cli
```

The local browser check runs synthetic passing and failing plans against a
temporary loopback page. It also checks a CLI retry after a shared checkpoint,
including reuse of a synthetic session cookie, and a runner retry after the
test deliberately closes a real Chromium page.
The latter verifies session replacement and cleanup; it does not simulate a
Chromium process crash. These checks do not establish comprehensive browser or
axe coverage.

ZIP input is selected by its `.zip` extension, regardless of letter case, and
validated in memory before execution; it is not extracted to disk. Archives
must contain a root `plan.json` and only the referenced case files, with safe
relative paths. The CLI limits archives to 10 MiB compressed, 32 MiB expanded,
and 1,000 entries. Invalid archives stop the run before browser execution.
