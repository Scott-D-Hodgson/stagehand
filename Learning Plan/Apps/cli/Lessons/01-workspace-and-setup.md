# Lesson 1: Workspace and development setup

[Course outline](../README.md) · [Next: command entry](02-command-entry.md)

The CLI is the `@stagehand/cli` npm workspace. Its package declares the `stagehand` executable and builds plan-engine and runner-core before compiling its own TypeScript. `src/main.ts` is the executable entry point; `src/cli.ts` contains command behaviour.

From the repository root, build it and inspect its help:

```sh
npm run build --workspace @stagehand/cli
node apps/cli/dist/main.js --help
```

Running a plan requires Playwright Chromium. Follow the [application setup](../../../../apps/cli/README.md): the dev-container image includes Linux system libraries, while the Chromium browser itself must be installed separately.

## Try it

Find the executable, build script, and package dependencies in `apps/cli/package.json`. Explain why building the CLI also builds its dependencies.

## You are ready when

You can build the workspace and distinguish the browser binary from its operating-system libraries.
