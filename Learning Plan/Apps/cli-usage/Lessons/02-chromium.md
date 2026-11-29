# Lesson 2: Install Chromium

[Previous](01-setup.md) · [Course outline](../README.md) · [Next: prepare a plan](03-prepare-plan.md)

The CLI uses Playwright-managed Chromium. Installing a browser on your computer separately does not replace this setup. From the repository root, in the same environment that will run the CLI, run:

```sh
npx playwright install chromium
```

For the development container, the current image includes Chromium's Linux system libraries, but the browser binary is installed separately. Rebuild an older container to obtain the libraries. Alternatively, an administrator can install the missing libraries in an existing Linux container:

```sh
npx playwright install-deps chromium
```

The command above installs operating-system packages and requires the appropriate administrator privileges. Browser installation in the host and browser installation in a dev container are separate: install Chromium where the CLI runs. The plan can supply browser settings such as headless mode; the initial CLI does not provide browser-selection or browser-configuration command-line options.

## Try it

Install Chromium in your intended execution environment, then complete the local browser check in the [troubleshooting lesson](06-troubleshooting.md).

## You are ready when

You can distinguish the Chromium binary from the Linux libraries it needs and know where both are installed.
