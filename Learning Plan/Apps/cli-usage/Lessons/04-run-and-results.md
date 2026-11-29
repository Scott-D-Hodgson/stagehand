# Lesson 4: Run a plan and read the results

[Previous](03-prepare-plan.md) · [Course outline](../README.md) · [Next: environment and cancellation](05-environment-and-cancellation.md)

From the repository root, replace the example path with the actual plan path. Quote the path when it contains spaces:

```sh
node apps/cli/dist/main.js run "my-plan/plan.json"
node apps/cli/dist/main.js run "my-plan.zip"
```

The CLI validates the plan and referenced cases, displays an authorization and side-effects reminder, and executes cases sequentially. It prints case outcomes and a run summary; warnings and diagnostics appear on standard error. A passing run exits with code `0`, a test failure with `1`, cancellation with `2`, invalid arguments or plan/preparation with `3`, and an operational error with `4`.

To inspect the code immediately after the command, use `echo $?` in Bash or `$LASTEXITCODE` in PowerShell. A failed test is a result to investigate; an operational error means the run could not complete as intended.

The initial CLI does not write a result file or offer data-set selection and other run options. A terminal summary does not mean a JSON report was saved.

## Try it

Run a synthetic plan against an authorised test target. Read the case and run outcomes, then check the exit code in your terminal.

## You are ready when

You can start a run and distinguish a passing test, a failing test, and an operational error.
