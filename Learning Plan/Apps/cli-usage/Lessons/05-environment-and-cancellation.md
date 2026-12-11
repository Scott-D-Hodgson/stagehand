# Lesson 5: Environment values and stopping a run

[Previous](04-run-and-results.md) · [Course outline](../README.md) · [Next: troubleshooting](06-troubleshooting.md)

A plan can refer to an environment variable by name. Set its value in the same environment and terminal that launches the CLI. For a synthetic example, if the plan expects `STAGEHAND_EXAMPLE`, use one of these before the run:

```sh
export STAGEHAND_EXAMPLE="example-value"
```

In PowerShell, use:

```powershell
$env:STAGEHAND_EXAMPLE = "example-value"
```

Replace the example name with the name required by your plan. These examples use non-sensitive values. For real credentials, use your organisation's approved environment or secret-injection process; avoid putting secrets in plans, command history, identifiers, or paths. The runner redacts resolved protected values from supported diagnostics, but arbitrary output and evidence still require care.

Press Ctrl+C to request cancellation. The runner interrupts an active Wait and
stops before starting further case work. Other active browser actions are not
forcibly interrupted, and completed actions are not undone.

## Try it

For a synthetic plan that uses an environment reference, set a non-sensitive example value and run the plan. Confirm that the value is available to the process without adding it to the plan.

## You are ready when

You know where to supply a plan's environment values and what cancellation does.
