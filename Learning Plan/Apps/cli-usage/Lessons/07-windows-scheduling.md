# Lesson 7: Prepare a Windows scheduled run

> “What does a scheduled run need when my terminal isn't open?” — Sam “Schedule” Singh, Test Author

[Previous](06-troubleshooting.md) · [Course outline](../README.md) · [Skill check](../quiz.md)

Windows Task Scheduler starts a program under a chosen Windows account. The
current Stagehand CLI runs with Node.js from a repository checkout; it is not yet
a standalone executable. The action, path examples, and exit codes are
in the [CLI README](../../../../apps/cli/README.md#windows-task-scheduler).
The owner reported successful manually started tasks under their Windows
account with both Task Scheduler logon modes, each returning `0x0` and
delivering an IFTTT notification. The owner also confirmed that a timed trigger
worked while signed out.

The scheduled account needs a Windows installation of the pinned Node.js and
npm versions, the repository dependencies and built CLI, and Playwright's
Chromium. The dev container's Linux installation is separate. Install Chromium
for the same account, or use a deliberate shared browser path for both install
and run. The account also needs access to the plan, result directory, target,
and any environment values referenced in the plan. A variable set in an
interactive terminal or container is not automatically present in the task.
Keep credentials and webhook keys out of the plan and task arguments.

Use absolute paths for `node.exe`, the CLI, the plan, and any result file. Set
the task's **Start in** directory to the checkout root. Create the result
directory beforehand. The CLI preserves an existing result by adding a number
to a new filename; operational errors do not produce a result document.
Task Scheduler records the program's exit code, but the direct action does not
capture its console output.

The owner also reported that the task created a numbered result file without
overwriting an existing one. If Windows and a Linux dev container share the
checkout's `node_modules`, reinstalling dependencies for one environment can
leave the other unable to resolve workspace packages. A separate Windows
checkout is one way to keep a scheduled installation independent.

An experimental Windows executable and its Playwright and axe dependencies can
be assembled into a folder. An isolated copy has run a synthetic local Chromium
plan with accessibility scanning, but Chromium is still installed separately.
The owner reported successful manually started package tasks under both logon
modes, with notifications and result files. A timed signed-out package run and
use on another machine remain unverified. See the CLI README for the
prototype's build prerequisites, redistribution caveats, and limits.

The executable embeds Node and bundled Stagehand code; the folder also holds
separate Playwright and axe packages and licence notices. Moving only the
executable leaves those dependencies behind. The executable checks its own
sidecars before loading them, even if parent directories contain packages.
Fresh Windows installs with `npm ci --ignore-scripts` and normal `npm ci`, and
the package build, passed with focused licence, missing-sidecar, and local
Chromium checks. The owner also reported a successful isolated run and a
manually started Task Scheduler run of the revised package, with notification
and result file. A timed signed-out run of that package was deferred, and use
on another machine still needs verification.

## Try it

In a Windows terminal running as the intended task account, build the CLI,
install Chromium, and run a synthetic plan that uses a non-sensitive test
environment variable. Confirm the result file and exit code. Then configure a
manual-run Task Scheduler action using the same account and absolute paths;
run it once and compare its result. Do not use an actual credential in an
example plan or task argument.

## You are ready when

- You can explain why a container's browser and environment do not establish a
  working Windows task.
- You can identify the task's program, arguments, working directory, and
  account without storing secrets in those fields.
- You can distinguish a completed result file from a task exit code and console
  diagnostics.

[Previous](06-troubleshooting.md) · [Course outline](../README.md) · [Skill check](../quiz.md)
