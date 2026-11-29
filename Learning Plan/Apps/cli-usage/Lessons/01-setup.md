# Lesson 1: Set up Stagehand

[Course outline](../README.md) · [Next: Chromium](02-chromium.md)

The current CLI runs from a Stagehand repository checkout. Open a terminal in the repository root: the directory containing the root `package.json`. The [development setup](../../../../CONTRIBUTING.md#development-toolchain) describes the dev container and current Node.js and npm pins. The dev-container configuration expects a local `.env` file at the repository root; it may be empty if no environment settings are needed. Keep any credentials in this ignored local file out of Git.

In an existing dev container, dependencies are normally installed when the container is created. If they are missing, install them from the repository root, then build the CLI:

```sh
npm ci
npm run build --workspace @stagehand/cli
node apps/cli/dist/main.js --help
```

The help command should print usage without launching a browser. On a host system, use the Node.js and npm versions in the repository's `package.json`. This repository also contains other workspaces; dependency installation may require the project's configured private-package credentials. Follow the repository setup rather than putting tokens into a plan or command history.

## Try it

Open a terminal in the environment where you intend to run the plan and run the build and help commands. Confirm that `node --version` and `npm --version` match the repository pins.

## You are ready when

You can display CLI help from the repository root and know which environment will run the browser.
