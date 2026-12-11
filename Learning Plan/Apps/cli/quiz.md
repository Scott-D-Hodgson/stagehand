# CLI course skill check

[Course outline](README.md)

Answer before checking the explanations below.

1. Which files separate process setup from command handling?
2. What happens before an invalid plan reaches the runner?
3. What inputs does the command accept?
4. How do exit codes distinguish an assertion failure from an operational error?
5. What does Ctrl+C stop, and what does it leave running?
6. How does an environment reference differ from its protected value?
7. What does the real Chromium test add beyond the focused CLI tests?
8. Which reporting and input features are still future work?

## Suggested answers

1. `main.ts` sets up the process and signal; `cli.ts` handles the command and delegates to injected dependencies.
2. The loader reports issues and the CLI exits with code 3 without invoking execution.
3. A JSON plan and its referenced cases, or an editor-exported ZIP with its plan and cases.
4. A failed test returns 1; an operational error returns 4.
5. It interrupts an active Wait and prevents new case work; other browser actions are not forcibly interrupted, and completed actions are not undone.
6. The reference names an environment variable; the value comes from the process environment. Supported diagnostics redact protected values, but arbitrary literals and evidence still require care.
7. It runs synthetic passing and failing plans, checks a CLI retry with a shared checkpoint and session cookie, and forces a real page to close to check runner recovery. It does not simulate a browser-process crash or establish comprehensive browser or axe coverage.
8. Additional options and data-set selection remain future work. An explicit `--output` already writes a validated result for a completed pass or failure.
