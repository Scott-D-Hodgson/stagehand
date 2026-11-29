# Lesson 2: Command entry and argument handling

[Previous](01-workspace-and-setup.md) · [Course outline](../README.md) · [Next](03-plan-to-runner.md)

Node starts `main.ts`, which creates an abort controller, handles Ctrl+C, and passes command arguments and real dependencies to `runCli`. The CLI accepts `--help`, `-h`, or `run <plan.json>`. Other argument shapes return the invalid-input exit code.

`runCli` accepts its loader, runner, environment, output functions, and optional cancellation signal as dependencies. This lets focused tests exercise command behaviour without launching a browser. The default dependencies connect those boundaries to the actual packages and process streams.

## Try it

Trace `--help` and an invalid argument through `main.ts` and `cli.ts`. Identify which stream each message uses and the resulting exit code.

## You are ready when

You can explain why command parsing stays separate from loading a plan and executing it.
