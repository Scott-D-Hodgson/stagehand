# Lesson 7: CLI command structure

> “What should a command-line user type, and what should each command promise?” — Clara “CLI Crafter” Clark, Developer

[← Previous: failure cleanup](06-failure-cleanup.md) · [Phase outline](../README.md) · [Next: cli overrides →](08-cli-overrides.md)


A command-line interface (CLI) gives named commands, options, help text, output, and exit codes to people and automation. Commands should be small promises, such as validate a plan or run it.

The CLI is a thin doorway into shared packages. It should not create different validation or execution rules.

The Stagehand `run` command accepts a JSON plan or portable ZIP. The JSON path
uses plan-engine; the ZIP path uses the CLI's in-memory loader and shared
validation. Both delegate preparation and execution to runner-core. The command
reports per-case outcomes and uses distinct process exit codes. An explicit
output path requests a JSON result for a completed pass or failure. See the [CLI README](../../../apps/cli/README.md)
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
