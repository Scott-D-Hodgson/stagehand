# Lesson 3: Prepare a plan

[Previous](02-chromium.md) · [Course outline](../README.md) · [Next: run a plan](04-run-and-results.md)

The CLI accepts a version 1 JSON plan and its referenced case files. If you exported a ZIP from the editor, extract it first and keep the plan and case files together in their original relative locations. Select the plan JSON file for the command; do not pass the ZIP itself.

For example, if extraction produces a plan at `my-plan/plan.json` and a case it references at `my-plan/cases/example.json`, keep that folder relationship intact. Your export may use different names. Paths to files must be accessible in the environment running the CLI; a host path is not automatically a path inside a dev container.

Review the plan's target and browser settings before running it. Use only a site you are authorised to test and consider what its actions might change. A plan can use environment-variable references; prepare those separately as described in [lesson 5](05-environment-and-cancellation.md).

## Try it

Export or obtain a synthetic plan, extract it if needed, and locate its plan JSON and referenced case files. Identify the actual plan path from your CLI terminal.

## You are ready when

You can point to the plan JSON and explain why its referenced files need to stay together.
