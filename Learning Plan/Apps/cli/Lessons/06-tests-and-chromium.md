# Lesson 6: Tests and real Chromium

> “What do the local Chromium checks prove about retries?” — Quinn “Quality Trail” Tully, Developer

[Previous](05-environment-and-diagnostics.md) · [Course outline](../README.md) · [Skill check](../quiz.md)

The focused CLI tests use injected dependencies to check command handling, mapping, and outcomes. They also check schema validation, protected-value redaction, exclusive numbered filenames, write failures, and incomplete runs that should not produce a file.

The local browser tests run passing and failing plans in Chromium and validate
saved results. A CLI retry test checks a shared checkpoint and a synthetic
session cookie. A separate runner test deliberately closes a real page, then
checks restart from the Case beginning and cleanup. The second test injects the
page closure; it does not simulate a browser-process crash. Together these
checks cover different boundaries, but not comprehensive browser,
accessibility, or security behaviour. The GitHub Actions workflow is configured
to run the CLI browser checks; its execution for this change remains unverified.

After completing the [Chromium setup](../../../../apps/cli/README.md), run from the repository root:

```sh
npm test --workspace @stagehand/cli
npm run test:browser --workspace @stagehand/cli
```

## Try it

Compare `test/cli.test.js` and `test/real-browser.test.js`. Identify one condition checked with a test double and one exercised through the real browser.

## You are ready when

You can explain what each check verifies and what it leaves for future integration work.

[Previous](05-environment-and-diagnostics.md) · [Course outline](../README.md) · [Skill check](../quiz.md)
