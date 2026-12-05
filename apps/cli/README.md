# Stagehand CLI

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
| `2` | Cancelled before further cases started. |
| `3` | Invalid arguments, plan, or preparation prevented execution. |
| `4` | Operational error prevented completion. |

Ctrl+C requests cancellation before the next case; it does not forcibly stop an
active step. With `--output`, completed passing and failing runs write a
validated JSON result. Existing files are preserved: the CLI tries names such
as `result (1).json` and prints the path it actually wrote. The parent directory
must already exist. Invalid input, preflight errors, cancellation, and
operational failures do not produce a result file in this initial slice. A
result creation or write failure exits with code `4`. Further command options
and data-set selection are later slices. Production-target identification and
production-specific acknowledgement remain deferred to [TE-019](../../Planning/Backlog/technical-enablers/te-019-production-target-identification-and-warning.md).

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
