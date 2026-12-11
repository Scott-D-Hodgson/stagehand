# Lesson 4: Outcomes and cancellation

[Previous](03-plan-to-runner.md) · [Course outline](../README.md) · [Next](05-environment-and-diagnostics.md)

The CLI prints case outcomes and a run summary. Diagnostics and warnings go to standard error; outcomes go to standard output. Automation can use the process exit code:

| Code | Meaning |
| --- | --- |
| 0 | Passed or help displayed. |
| 1 | Test failure. |
| 2 | Cancelled. |
| 3 | Invalid arguments, plan, or preparation. |
| 4 | Operational failure. |

Ctrl+C aborts the signal passed to the runner. Cancellation interrupts active
Waits and stops new case work. Other active browser actions are not forcibly
interrupted, and completed actions are not undone.

For a completed pass or failure, an explicit `--output` path asks the CLI to build a validated result document, apply protected-value redaction, and write JSON. File creation is exclusive: if the requested filename exists, the writer tries numbered alternatives. Invalid input, preflight errors, cancellation, and operational failures do not write a result in this slice; a result creation or write failure returns code `4`.

The result includes each started step's zero-based position in expanded execution order, outcome, and duration. Waits and automatic accessibility assessment are included in its duration; unstarted steps are absent. Source-level shared-step identity is not yet serialized.

## Try it

Read the outcome mapping in `runCli` and the exclusive creation in `result-file.ts`. Explain why a failed assertion and a browser startup failure have different exit codes, and why two simultaneous writers cannot overwrite each other.

## You are ready when

You can explain the output streams, each exit code, and the limit of cancellation.
