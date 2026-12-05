# Lesson 7: Case preparation

> “How are case inputs and shared steps prepared before the first step is dispatched?” — Casey “Case Composer” Cole, Developer

[← Previous: step dispatch](06-step-dispatch.md) · [Course outline](../README.md) · [Next: accessibility scans →](08-accessibility-scans.md)


`executeCase({ case, planVariables?, dataSets?, selectedDataSet?, sharedSteps?, environment? })` asks `plan-schema` for the case `dataSets.default` values, layers any explicit per-case data set over them, expands `sharedSteps` markers, then prepares detached steps using the run locale. Supported `{ "var": "name" }` references are replaced, and numbers/booleans become text for text destinations. The selected definitions sit below step variables but above same-named case and plan definitions. A caller-supplied `environment` map resolves selected `{ "env": "NAME" }` values; it is not `process.env`.

Preparation covers the whole case before dispatch starts. A `CasePreparationError` retains the case ID, source path, reason, message, and shared-step identity when applicable; no step from that call is dispatched. A runtime `StepExecutionError` retains the same shared-step identity. When protected values are used, soft assertion failures and retained accessibility evidence are redacted, and hard execution errors use a redacted cause.

This is a case-session boundary. Chromium and the session already exist when `executeCase` is called. `executePlanRun` uses the same preparation before it launches Chromium. The CLI loads the plan and supplies environment values to the runner; preparation does not read `process.env` itself.

`prepareRunForExecution` is the browser-free part of that boundary. It takes a caller-selected list of cases plus the same locale, data-set, shared-step, and environment inputs, then returns all prepared cases without opening or receiving a browser session. `executePlanRun` calls it before launching Chromium.

For a Today-based Date variable, the runner captures the machine's local
calendar date once for the plan preparation, unless the caller supplies
`today`. Each Case and retry uses its already prepared value. This date comes
from the machine running the CLI, not the configured browser time zone or the
monotonic clock used to measure elapsed time.

```mermaid
flowchart LR
    subgraph R[runner-core]
        I[Selected cases and fixed inputs] --> P[prepareRunForExecution]
        D[Prepared case list]
        E[CasePreparationError]
        B[executePlanRun launches Chromium]
    end
    subgraph S[plan-schema]
        X[Select data set, expand shared steps, and prepare]
    end
    P --> X
    X -->|all prepared| D
    X -->|missing or invalid input| E
    D --> B
```

This helper is a gate before the browser, not the browser runner itself. It either returns every prepared case or reports the first preparation problem.

Plan preparation accepts `settings.retryCount` and `retryCheckpoint` steps,
including checkpoints expanded from shared steps. Plan execution uses the
private `retry-state.ts` helper to spend a Case-wide budget and resume after
the latest checkpoint in an open session. If the page closes or Chromium
disconnects, a remaining retry starts from the Case beginning in a replacement
session. The direct `executeCase` API still rejects retry policies and checkpoints.
It also rejects Case notification settings; notifications are handled by plan
execution, not silently ignored by the direct Case-session API.
Replacement consumes the same Case-wide retry budget. If cleanup or setup fails,
execution stops with an operational error; cancellation during cleanup prevents
another session from starting. The attempt history is retained in the run outcome.

When configured, plan execution sends an IFTTT notification after each completed
attempt. The environment map supplies the protected key; the Case supplies only
the event and environment-variable name. A failed delivery adds a safe warning
without changing the Case outcome. Its bounded delivery time is excluded from
active Case time.

## Try it

Place a valid navigation step before a later missing variable. Then replace the missing-variable case with an unknown selected data-set name. Explain why navigation still does not occur in either case.

Prepare two Cases with a Today-based Date variable and an explicit `today`.
Explain why both prepared values stay the same if a retry occurs after midnight.

## You are ready when

- You can distinguish preparation from step-by-step resolution.
- You can state the current browser-startup boundary honestly.
- You can distinguish plan retries, session replacement, and the direct Case API.
- You can explain where the Date variable's run date comes from and how retries reuse it.

[← Previous: step dispatch](06-step-dispatch.md) · [Course outline](../README.md) · [Next: accessibility scans →](08-accessibility-scans.md)
