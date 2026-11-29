# Lesson 3: From plan file to execution

[Previous](02-command-entry.md) · [Course outline](../README.md) · [Next](04-outcomes-and-cancellation.md)

`runCli` uses plan-engine to load a JSON plan and its referenced case files, or a CLI loader to read an editor ZIP in memory. Both paths use shared contract validation. Invalid input produces issues and stops before execution. For valid input, the CLI maps the loaded cases, plan locale, browser, timeout, accessibility, variables, shared steps, and environment into runner-core's plan-run options. Case settings travel with each case; the runner applies the existing preparation and execution rules.

The ZIP loader rejects unsafe, duplicate, missing, or unexpected entry paths and applies archive size and entry-count limits. It computes the same source fingerprint as the JSON loader for the same original plan and case bytes, so packaging does not change their identity.

The initial runner executes cases sequentially. The CLI reports a non-blocking authorization and side-effects warning before invoking the runner. It does not implement a separate validation or browser engine.

## Try it

Follow `dependencies.load`, the construction of `runSettings`, and `dependencies.run` in `apps/cli/src/cli.ts`. Compare the ZIP and JSON loading tests, including the fingerprint check. Identify which component owns each loading path and which owns execution.

## You are ready when

You can describe what prevents an invalid JSON plan or ZIP bundle from being handed to the browser.
