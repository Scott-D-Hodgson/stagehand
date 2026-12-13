# Lesson 3: Prepare a plan

[Previous](02-chromium.md) · [Course outline](../README.md) · [Next: run a plan](04-run-and-results.md)

The CLI accepts a version 1 JSON plan and its referenced case files, or a ZIP exported by the editor. You can pass the ZIP directly. If you choose to extract it, keep the plan and case files together in their original relative locations and pass the plan JSON file.

For direct ZIP input, use a `.zip` filename. The archive must contain `plan.json` at its root and only the referenced case files. It is checked in memory before the run, with limits of 10 MiB compressed, 32 MiB expanded, and 1,000 entries. If a bundle is rejected, consult the [CLI reference](../../../../apps/cli/README.md) and its diagnostic.

For example, if extraction produces a plan at `my-plan/plan.json` and a case it references at `my-plan/cases/example.json`, keep that folder relationship intact. Your export may use different names. Paths to files must be accessible in the environment running the CLI; a host path is not automatically a path inside a dev container.

Review the plan's target and browser settings before running it. Use only a site you are authorised to test and consider what its actions might change. A plan can use environment-variable references; prepare those separately as described in [lesson 5](05-environment-and-cancellation.md).

A Date variable can use a fixed date or Today, a signed offset in calendar
days, and a default format with locale-specific alternatives. The CLI captures
Today from the running machine's local calendar once per run, so Cases and
retries use the same date. See the [Date variable reference](../../../../packages/plan-schema/README.md)
for the JSON form and format tokens. The web editor can author these variables
and import valid ZIP bundles containing them.

The CLI can use a Case retry count and checkpoint markers. If a failed attempt
leaves the page closed or Chromium disconnected, a remaining retry creates a new session and starts
the Case from the beginning. Cleanup or replacement setup failure stops the
Case with an operational error. Detection currently covers a closed page or a
disconnected Chromium process; it does not identify every possible unusable state.

A Step can include a clock-time Wait such as
`{ "waitUntil": "09:30", "timeZone": "plan", "past": "nextDay" }`.
Omitted options use machine-local time and continue immediately when the time
has passed. Plan time requires a configured Plan browser time zone. Repeated
local times use the earlier occurrence; skipped times move forward by the clock
change. The editor can author this Wait type. See the
[CLI reference](../../../../apps/cli/README.md) for the current format.

For a CSS or XPath target, an optional `innerText` string narrows matching to
the element's actual text after whitespace is trimmed and collapsed. Matching
is exact and case-sensitive, and the combined target must be unique. The same
condition can be authored for Locator Waits and Click, Fill, Type, Select
option, Assert text, Assert HTML, and Assert value Steps in the editor.
Unsupported conditioned targets retain their read-only safeguard.

A Case can also name an IFTTT event and the environment variable holding its
webhook key. Each completed attempt sends the Case ID, attempt number, and
outcome. A delivery warning does not change the Case result. The key itself
belongs in the CLI environment, not the plan. See the [CLI reference](../../../../apps/cli/README.md)
for the Case JSON. In the web editor, enable Notifications in Features to
configure the event and environment-variable name on the Case page.

## Try it

Export or obtain a synthetic plan and identify its ZIP path from your CLI terminal. If using extracted files instead, locate the plan JSON and its referenced cases.
In a synthetic Case, identify the notification event and environment-variable
name without adding a real webhook key to the Case file.

## You are ready when

You can identify either the ZIP or plan JSON to run and explain why referenced case paths matter.
You can also explain why notification configuration stores a key's environment
variable name rather than the key.
