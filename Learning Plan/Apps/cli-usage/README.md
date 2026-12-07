# Course: Using the Stagehand CLI

This course is for someone who wants to run a Stagehand test plan. You do not need to understand the CLI's source code. The [CLI application README](../../../apps/cli/README.md) is the current command reference; the separate [CLI implementation course](../cli/README.md) is for contributors changing the CLI.

## What you will learn

- Prepare the current repository-based CLI and install Playwright Chromium.
- Prepare a plan and the files it references.
- Configure Case retries and understand when a lost session is replaced.
- Configure a Case's IFTTT event without storing its webhook key in the plan.
- Understand how Date variables use the run's local calendar date.
- Run the plan and interpret its output and exit status.
- Request a JSON result file without overwriting an earlier result.
- Supply environment values, stop a run, and troubleshoot common problems.
- Prepare a Windows Task Scheduler action for the current repository-based CLI.

## Before you begin

You need a terminal, access to the Stagehand repository, and a plan for a site you are authorised to test. The current CLI is built from the repository; a separate published CLI installer is not yet provided. The repository development container is one supported way to prepare the current toolchain.

## Lessons

1. [Set up Stagehand](Lessons/01-setup.md)
2. [Install Chromium](Lessons/02-chromium.md)
3. [Prepare a plan](Lessons/03-prepare-plan.md)
4. [Run a plan and read the results](Lessons/04-run-and-results.md)
5. [Environment values and stopping a run](Lessons/05-environment-and-cancellation.md)
6. [Troubleshoot and verify](Lessons/06-troubleshooting.md)
7. [Prepare a Windows scheduled run](Lessons/07-windows-scheduling.md)

Finish with the [skill check](quiz.md). The CLI accepts an editor-exported ZIP directly or an extracted JSON plan. Commands and capabilities will change as the CLI develops; check the application README for the latest instructions.
