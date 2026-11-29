# Lesson 7: CLI command structure

> “What should a command-line user type, and what should each command promise?” — Clara “CLI Crafter” Clark, Developer

[← Previous: failure cleanup](06-failure-cleanup.md) · [Phase outline](../README.md) · [Next: cli overrides →](08-cli-overrides.md)


A command-line interface (CLI) gives named commands, options, help text, output, and exit codes to people and automation. Commands should be small promises, such as validate a plan or run it.

The CLI is a thin doorway into shared packages. It should not create different validation or execution rules.

The first Stagehand command, `stagehand run <plan.json>`, loads the plan and
referenced cases through plan-engine, then delegates preparation and execution
to runner-core. It reports per-case outcomes and uses distinct process exit
codes. The initial input is an extracted JSON plan; direct ZIP input and
persistent result files are later work. See the [CLI README](../../../apps/cli/README.md)
for setup, invocation, and current limits.

## Try it

Build the CLI, inspect `--help`, and run a synthetic plan against the local
test page. Compare the output and exit code for a passing and a failing run.
After following the Chromium setup in the CLI README, run these checks from
the repository root:

```sh
npm test --workspace @stagehand/cli
npm run test:browser --workspace @stagehand/cli
```

The first uses test doubles; the second exercises passing and failing synthetic
plans against a local page in Chromium. It is not comprehensive browser or axe coverage.

## You are ready when

You can design predictable commands that reuse package behaviour and explain errors plainly.

[← Previous: failure cleanup](06-failure-cleanup.md) · [Phase outline](../README.md) · [Next: cli overrides →](08-cli-overrides.md)
