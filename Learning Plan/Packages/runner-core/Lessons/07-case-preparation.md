# Lesson 7: Case preparation

> “How are case inputs and shared steps prepared before the first step is dispatched?” — Casey “Case Composer” Cole, Developer

[← Previous: step dispatch](06-step-dispatch.md) · [Course outline](../README.md) · [Next: accessibility scans →](08-accessibility-scans.md)


`executeCase({ case, planVariables?, dataSets?, selectedDataSet?, sharedSteps?, environment? })` asks `plan-schema` for the case `dataSets.default` values, layers any explicit per-case data set over them, expands `sharedSteps` markers, then prepares detached steps using the run locale. Supported `{ "var": "name" }` references are replaced, and numbers/booleans become text for text destinations. The selected definitions sit below step variables but above same-named case and plan definitions. A caller-supplied `environment` map resolves selected `{ "env": "NAME" }` values; it is not `process.env`.

Preparation covers the whole case before dispatch starts. A `CasePreparationError` retains the case ID, source path, reason, message, and shared-step identity when applicable; no step from that call is dispatched. A runtime `StepExecutionError` retains the same shared-step identity. When protected values are used, soft assertion failures and retained accessibility evidence are redacted, and hard execution errors use a redacted cause.

This is a case-session boundary. Chromium and the session already exist when `executeCase` is called. `executePlanRun` uses the same preparation before it launches Chromium. The CLI loads the plan and supplies environment values to the runner; preparation does not read `process.env` itself.

`prepareRunForExecution` is the browser-free part of that boundary. It takes a caller-selected list of cases plus the same locale, data-set, shared-step, and environment inputs, then returns all prepared cases without opening or receiving a browser session. `executePlanRun` calls it before launching Chromium.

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

The schema accepts `settings.retryCount` and `retryCheckpoint` steps, but
preparation rejects a positive count or any checkpoint, including one expanded
from shared steps. This prevents a run from silently ignoring a retry policy.
An omitted or zero count with no checkpoint remains executable. Retry
execution is future work.

The private `retry-state.ts` helper provides a small model for that future
work. It spends one retry from a Case-wide budget, remembers the latest
expanded checkpoint position, and chooses the following step when a session is
available. If a session is lost, it clears the checkpoint and chooses the Case
beginning. This helper does not launch, retry, or replace a session; it has not
been connected to the execution loop.

## Try it

Place a valid navigation step before a later missing variable. Then replace the missing-variable case with an unknown selected data-set name. Explain why navigation still does not occur in either case.

## You are ready when

- You can distinguish preparation from step-by-step resolution.
- You can state the current browser-startup boundary honestly.
- You can explain why a schema-valid retry policy is rejected by runner preparation.
- You can trace the private retry-state helper without mistaking it for a running retry loop.

[← Previous: step dispatch](06-step-dispatch.md) · [Course outline](../README.md) · [Next: accessibility scans →](08-accessibility-scans.md)
