# Lesson 6: Tests and real Chromium

[Previous](05-environment-and-diagnostics.md) · [Course outline](../README.md) · [Skill check](../quiz.md)

The focused CLI tests use injected dependencies to check command handling, mapping, and outcomes. They also check schema validation, protected-value redaction, exclusive numbered filenames, write failures, and incomplete runs that should not produce a file. The browser test starts a synthetic loopback page and runs passing and failing plans in Chromium, validating saved results. Together they cover different boundaries; neither establishes comprehensive browser, accessibility, or security coverage.

After completing the [Chromium setup](../../../../apps/cli/README.md), run from the repository root:

```sh
npm test --workspace @stagehand/cli
npm run test:browser --workspace @stagehand/cli
```

## Try it

Compare `test/cli.test.js` and `test/real-browser.test.js`. Identify one condition checked with a test double and one exercised through the real browser.

## You are ready when

You can explain what each check verifies and what it leaves for future integration work.
