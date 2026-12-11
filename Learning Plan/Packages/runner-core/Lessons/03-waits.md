# Lesson 3: Waits

> “How does Stagehand pause predictably without allowing an unbounded wait?” — Wendy “Wait Watcher” Walsh, Developer

[← Previous: locators](02-locators.md) · [Course outline](../README.md) · [Next: actions →](04-actions.md)


Wait lists run in order. A wait may look for one locator, wait for `domcontentloaded` or `networkidle`, use a fixed delay, or wait until a clock time. Locator and Page-state waits have independent timeouts; fixed delays are limited to 1–30,000 milliseconds. A clock-time Wait can intentionally run longer and does not count against the active Case execution limit.

Clock-time Waits use machine-local time by default, or the explicitly configured
Plan time zone when selected. A past time either continues immediately or waits
until the following day. Offset transitions use the earlier repeated time or
move a skipped time forward by the gap. The run's cancellation signal promptly
interrupts each Wait type; cancellation then proceeds through normal cleanup.

Navigate, Click, Type, Fill, Select option, Assert text, Assert HTML, and
Assert value Steps may have `before` and `after` lists. Think of them as a
checklist around the Step: finish every “before” item, perform the action or
assertion, then finish every “after” item. A soft assertion still reaches its
After list; a hard failure stops before it.

```mermaid
flowchart LR
    B[Before waits in order] --> A[Action or assertion]
    A --> F[After waits in order]
    F --> N[Next step]
    B -. failure stops here .-> E[Step error]
    A -. failure stops here .-> E
    F -. failure stops here .-> E
```

There is no shortcut around a failed wait. Each successful box must finish before the next one begins.

## Try it

Create a paper sequence with a locator wait, click, fixed delay, and network-idle wait. Mark where a failure stops the sequence.

## You are ready when

- You can state the supported wait forms.
- You can explain ordering and timeout boundaries.

[← Previous: locators](02-locators.md) · [Course outline](../README.md) · [Next: actions →](04-actions.md)
