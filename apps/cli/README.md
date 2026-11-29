# Stagehand CLI

The first CLI slice loads a version 1 JSON plan and its referenced case files,
validates them, and runs the cases sequentially in Playwright Chromium. It uses
the plan's locale, browser, timeout, accessibility, variables, and shared-step
settings, plus case settings and default data sets. Environment-variable
references are resolved from the process environment during preparation.

From the repository root, build the CLI and install the Playwright browser:

```sh
npm run build --workspace @stagehand/cli
npx playwright install chromium
```

The Stagehand dev-container image includes Chromium's Linux system libraries;
rebuild an older container to pick them up. For the current container without
a rebuild, install them with `npx playwright install-deps chromium` using
administrator privileges. Extract an editor-exported ZIP first, keeping the
plan and case paths together, then run:

```sh
node apps/cli/dist/main.js run /path/to/plan.json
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
active step. Direct ZIP input, result-file output, additional command options,
and data-set selection are later slices. Production-target identification and
production-specific acknowledgement remain deferred to [TE-019](../../Planning/Backlog/technical-enablers/te-019-production-target-identification-and-warning.md).

Run the focused checks and, after installing Chromium, the local-page browser
check from the repository root:

```sh
npm test --workspace @stagehand/cli
npm run test:browser --workspace @stagehand/cli
```

The local browser check runs synthetic passing and failing plans against a
temporary loopback page. It does not establish comprehensive browser or axe
coverage.
