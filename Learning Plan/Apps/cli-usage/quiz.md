# CLI usage skill check

[Course outline](README.md)

Try answering these before reading the answers.

1. Where do you run the build and CLI commands?
2. Where must Playwright Chromium be installed if you run inside a dev container?
3. Can the CLI run the editor's ZIP directly?
4. What do exit codes `0`, `1`, `3`, and `4` mean?
5. How does a plan receive an environment-variable value?
6. What happens to an active step after Ctrl+C?
7. Does a terminal summary create a JSON result file?
8. What does the local browser check demonstrate?

## Suggested answers

1. In a terminal at the Stagehand repository root, after installing dependencies.
2. Inside that container, because it is the environment launching the browser. The current image also includes the Linux system libraries.
3. Yes. You can also extract it and pass the plan JSON while preserving referenced case paths.
4. Respectively: pass or help; test failure; invalid input or preparation; operational error. Cancellation is `2`.
5. Set the named variable in the CLI process environment using an appropriate secure method.
6. Cancellation prevents new case work but does not forcibly interrupt the active step or undo completed actions.
7. No. Persistent result-file output remains future work.
8. It exercises passing and failing synthetic plans against a local page in Chromium; it does not establish comprehensive browser or accessibility coverage.
