# Course: Phase 3 — Execution engine and CLI

Phase 3 turns validated documents into controlled automated runs and exposes that behaviour through a command-line interface (CLI).

The CLI runs JSON plans or portable ZIP bundles sequentially, reports outcomes in the terminal, and can write a JSON result to an explicit path for completed passing or failing runs. Additional execution options remain future work. See the [CLI lesson](Lessons/07-cli-commands.md) for the current commands and verification exercise.

## In this phase you will learn

- How complete plans are orchestrated across isolated cases.
- How concurrency, timeouts, cancellation, failure, and cleanup interact.
- How CLI commands, overrides, exit behaviour, and automation fit around the engine.

## Do I need this phase?

- [ ] I am building full-plan execution or the CLI.
- [ ] I need to reason about concurrent cases or cancellation.
- [ ] I am defining automation-friendly errors and exit codes.

## Prerequisites

Complete the Phase 1 contracts, browser lifecycle, inputs, and error-policy lessons first.

## Lessons

1. [Full-plan orchestration](Lessons/01-plan-orchestration.md)
2. [Case isolation](Lessons/02-case-isolation.md)
3. [Concurrent execution](Lessons/03-concurrency.md)
4. [Timeouts](Lessons/04-timeouts.md)
5. [Cancellation](Lessons/05-cancellation.md)
6. [Failure and cleanup](Lessons/06-failure-cleanup.md)
7. [CLI command structure](Lessons/07-cli-commands.md)
8. [CLI overrides](Lessons/08-cli-overrides.md)
9. [Automation behaviour](Lessons/09-automation.md)

Finish with the [Phase 3 skill check](quiz.md).
