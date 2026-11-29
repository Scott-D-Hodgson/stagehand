# Lesson 5: Environment values and diagnostics

[Previous](04-outcomes-and-cancellation.md) · [Course outline](../README.md) · [Next](06-tests-and-chromium.md)

Plans can refer to environment-variable names rather than storing protected values. The CLI supplies the process environment to runner-core for preparation. Supported runner evidence redacts resolved protected values; this is not a guarantee that arbitrary plan literals, identifiers, file paths, or all retained evidence are safe for secrets.

Operational browser errors are translated into fixed setup guidance instead of displaying raw browser output. Assertion failure classification must survive redaction so a failed check remains a failed run rather than becoming an operational error.

## Try it

Read `describeOperationalError` and the runner tests for protected assertion failures. Trace how a synthetic protected value is supplied and why the test checks both the outcome and the diagnostic.

## You are ready when

You can distinguish a protected reference from its value and explain the limits of redaction.
