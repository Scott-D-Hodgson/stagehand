# Course: Understanding `@stagehand/cli`

This course follows a plan from the command line into the existing Stagehand loader and runner. Use the [CLI README](../../../apps/cli/README.md) for current setup and commands, the [Phase 3 course](../../Phase%203/README.md) for execution concepts, and the package courses for loader and runner internals.

## In this course you will learn

- How the CLI workspace is built and launched.
- How command arguments, help, and injected dependencies fit together.
- How validated plan files and settings reach sequential execution.
- How results, diagnostics, exit codes, and cancellation reach the operator.
- How environment references and redaction interact with diagnostic handling.
- How focused tests and a real Chromium check provide different evidence.

## Do I need this course?

- [ ] I am changing the CLI command, input handling, or output.
- [ ] I need to trace a plan through the loader and runner.
- [ ] I am reviewing process exit codes, cancellation, or browser verification.

## Current boundary

The `run` command accepts a JSON plan with referenced case files or an editor-exported ZIP and runs cases sequentially. An explicit `--output` path writes a validated, redacted JSON result for a completed pass or failure, preserving existing files with numbered names. Further run options and data-set selection are future work. The local Chromium check covers synthetic passing and failing plans, a CLI retry with a shared checkpoint and session cookie, and runner recovery after the test closes a real page. It does not simulate a browser-process crash or establish comprehensive browser or axe coverage.

## Lessons

1. [Workspace and development setup](Lessons/01-workspace-and-setup.md)
2. [Command entry and argument handling](Lessons/02-command-entry.md)
3. [From plan file to execution](Lessons/03-plan-to-runner.md)
4. [Outcomes and cancellation](Lessons/04-outcomes-and-cancellation.md)
5. [Environment values and diagnostics](Lessons/05-environment-and-diagnostics.md)
6. [Tests and real Chromium](Lessons/06-tests-and-chromium.md)

Finish with the [course skill check](quiz.md). Extend this course as the CLI grows.
