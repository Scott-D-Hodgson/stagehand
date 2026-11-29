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

Ctrl+C aborts the signal passed to the runner. Cancellation stops new case work; it does not forcibly interrupt an active step or undo actions already performed.

## Try it

Read the outcome mapping in `runCli`. Explain why a failed assertion and a browser startup failure have different exit codes.

## You are ready when

You can explain the output streams, each exit code, and the limit of cancellation.
