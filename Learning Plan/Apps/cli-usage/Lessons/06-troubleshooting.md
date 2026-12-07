# Lesson 6: Troubleshoot and verify

> “How can I tell whether my CLI setup works?” — Nora “Node Navigator” Finch, Test Author

[Previous](05-environment-and-cancellation.md) · [Course outline](../README.md) · [Next: Windows scheduling](07-windows-scheduling.md)

Use the message and exit code to choose what to check:

- **Command or build file not found:** run from the repository root and complete the build in [lesson 1](01-setup.md).
- **Chromium executable missing:** run `npx playwright install chromium` in the same environment as the CLI.
- **Linux shared library missing:** rebuild the current dev-container image or have an administrator install the Playwright system dependencies as described in [lesson 2](02-chromium.md).
- **Plan or case validation error:** check the reported path and issue; confirm the extracted case files remain at the paths referenced by the plan.
- **ZIP rejected:** check that it has a `.zip` extension, root `plan.json`, only referenced case files, safe relative paths, and is within the [archive limits](../../../../apps/cli/README.md).
- **Result file could not be created:** check that the parent directory exists and is writable, and that an available filename can be created. The CLI preserves existing files; it reports a result-output failure with exit code `4` even if the test itself passed or failed.
- **Test failure:** review the case and step diagnostic, then investigate the test or target. A test failure is different from a browser startup problem.
- **Operational error:** check browser installation and the execution environment. The CLI intentionally gives general guidance instead of printing raw browser output.

To check that this checkout can run a local synthetic page in Chromium, run from the repository root:

```sh
npm run test:browser --workspace @stagehand/cli
```

This check creates a local test page and runs passing and failing synthetic
plans. It checks a CLI retry after a shared checkpoint, including reuse of a
synthetic session cookie, and a runner retry after the test deliberately closes
a Chromium page, including session cleanup. It
does not simulate a browser-process crash or verify every browser feature or
accessibility scenario.

## Try it

Run the local browser check after setup. If it fails, use its output and the setup guidance to distinguish installation, library, and test issues.

## You are ready when

You can locate the relevant setup step and describe what the local browser check proves.

[Previous](05-environment-and-cancellation.md) · [Course outline](../README.md) · [Next: Windows scheduling](07-windows-scheduling.md)
