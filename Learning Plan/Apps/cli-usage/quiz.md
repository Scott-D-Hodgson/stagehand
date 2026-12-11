# CLI usage skill check

[Course outline](README.md)

Try answering these before reading the answers.

1. Where do you run the build and CLI commands?
2. Where must Playwright Chromium be installed if you run inside a dev container?
3. Can the CLI run the editor's ZIP directly?
4. What do exit codes `0`, `1`, `3`, and `4` mean?
5. How does a plan receive an environment-variable value?
6. What happens to an active step after Ctrl+C?
7. How do you request a JSON result, and what happens if its filename exists?
8. What does the local browser check demonstrate?
9. Which steps appear in a result after a hard failure?
10. Can the CLI execute a schema-valid Case with a positive retry count today?
11. Which date does a Today-based variable use, and can the editor author it yet?
12. Where does an IFTTT key belong, and what happens if a notification fails?
13. What must be available to a Windows scheduled task that ran successfully in a dev container?
14. What does the experimental Windows executable package contain, and what remains separate or unverified?

## Suggested answers

1. In a terminal at the Stagehand repository root, after installing dependencies.
2. Inside that container, because it is the environment launching the browser. The current image also includes the Linux system libraries.
3. Yes. You can also extract it and pass the plan JSON while preserving referenced case paths.
4. Respectively: pass or help; test failure; invalid input or preparation; operational error. Cancellation is `2`.
5. Set the named variable in the CLI process environment using an appropriate secure method.
6. Cancellation interrupts an active Wait and prevents new case work. Other active browser actions are not forcibly interrupted, and completed actions are not undone.
7. Supply `--output` and a path. The CLI preserves existing files, selects a numbered name, and reports the actual path. A terminal summary alone does not create a file.
8. It exercises passing and failing synthetic plans, a CLI checkpoint retry, and a runner retry after a deliberately closed Chromium page. It does not simulate a browser-process crash or establish comprehensive browser or accessibility coverage.
9. Started steps, including the step that failed, appear with their zero-based expanded positions, outcomes, and durations. Steps that never started do not appear.
10. Yes. If the page closes or Chromium disconnects, a remaining retry starts the Case from the beginning in a replacement session.
11. It uses the CLI machine's local calendar date captured once per run, including retries. The editor can author Date variables and import valid ZIP bundles containing them.
12. The Case names an environment variable, and the key is supplied in the CLI process environment. A delivery warning is reported separately without changing the Case outcome.
13. Windows needs its own built CLI and dependencies, compatible Chromium, accessible plan and output paths, and the required environment values for the scheduled account. A container's binaries and terminal environment are separate. The owner reported successful manually started tasks under both logon modes and confirmed that a timed trigger worked while signed out.
14. It contains an executable with Node and bundled Stagehand code, sidecar Playwright and axe packages, and licence notices. Chromium is installed separately. Fresh Windows installs, the package build, missing-sidecar checks, and a local Chromium test passed. The owner reported an isolated run and a manually started task using the revised package, with notification and result file. A timed signed-out run was deferred; another machine and broader redistribution review remain unverified.
