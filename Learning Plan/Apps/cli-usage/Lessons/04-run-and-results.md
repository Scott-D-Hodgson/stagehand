# Lesson 4: Run a plan and read the results

[Previous](03-prepare-plan.md) · [Course outline](../README.md) · [Next: environment and cancellation](05-environment-and-cancellation.md)

From the repository root, replace the example path with the actual plan path. Quote the path when it contains spaces:

```sh
node apps/cli/dist/main.js run "my-plan/plan.json"
node apps/cli/dist/main.js run "my-plan.zip"
node apps/cli/dist/main.js run "my-plan.zip" --output "results/result.json"
```

The CLI validates the plan and referenced cases, displays an authorization and side-effects reminder, and executes cases sequentially. It prints case outcomes and a run summary; warnings and diagnostics appear on standard error. A passing run exits with code `0`, a test failure with `1`, cancellation with `2`, invalid arguments or plan/preparation with `3`, and an operational error with `4`.

To inspect the code immediately after the command, use `echo $?` in Bash or `$LASTEXITCODE` in PowerShell. A failed test is a result to investigate; an operational error means the run could not complete as intended.

Use `--output` to request a JSON result file for a completed passing or failing run. Create the destination directory first. If the name exists, the CLI preserves it and chooses a name such as `result (1).json`; it prints the actual path. A write failure exits with code `4`. No result file is produced for invalid input, preflight errors, cancellation, or operational failures in this slice. Without `--output`, a terminal summary does not mean a file was saved. Data-set selection and further run options remain future work.

The result lists each started step's zero-based position in expanded execution order, outcome, and duration. Its duration includes waits and automatic accessibility assessment. Steps that were not started are not listed; the result does not yet include source-level shared-step identity.

When a Case has a positive retry count, its result also contains an `attempts`
list. Each entry records the starting expanded step index, outcome, started
steps, and diagnostics for that attempt. The Case-level step list keeps the
latest result for each position. The CLI writes a result file only for a
completed pass or failure, so a final operational error does not produce one.

## Try it

Run a synthetic plan against an authorised test target. Read the case and run outcomes, then check the exit code in your terminal.

## You are ready when

You can start a run and distinguish a passing test, a failing test, and an operational error.
