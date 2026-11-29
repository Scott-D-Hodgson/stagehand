# Lesson 3: From plan file to execution

[Previous](02-command-entry.md) · [Course outline](../README.md) · [Next](04-outcomes-and-cancellation.md)

`runCli` asks plan-engine to load and validate the JSON plan and its referenced case files. Invalid input produces issues and stops before execution. For valid input, the CLI maps the loaded cases, plan locale, browser, timeout, accessibility, variables, shared steps, and environment into runner-core's plan-run options. Case settings travel with each case; the runner applies the existing preparation and execution rules.

The initial runner executes cases sequentially. The CLI reports a non-blocking authorization and side-effects warning before invoking the runner. It does not implement a separate validation or browser engine.

## Try it

Follow `dependencies.load`, the construction of `runSettings`, and `dependencies.run` in `apps/cli/src/cli.ts`. Identify which package owns loading and which owns execution.

## You are ready when

You can describe what prevents an invalid plan from being handed to the browser and why exported ZIP files currently need extraction.
