# Lesson 6: Step dispatch

> “How does runner-core execute a validated list of steps in the intended order?” — Johnny “JavaScript Junior” Jones, Developer

[← Previous: assertions](05-assertions.md) · [Course outline](../README.md) · [Next: case preparation →](07-case-preparation.md)


`executeSteps(caseId, steps)` visits the array from first to last and sends each recognized action to its handler. Every supported action and assertion may have wait lists that wrap its work. A hard failure becomes `StepExecutionError` with the case ID, zero-based step index, action, and original cause. When `executeCase` dispatches expanded shared steps, the error also identifies the calling case step and the shared group/inner step. Soft assertion failures retain the same extra identity.

```mermaid
flowchart LR
    S[Validated step] --> B[Before waits]
    B --> A[Action or assertion]
    A --> W[After waits]
    W --> X[Eligible accessibility scan]
    X --> N[Next step]
```

The scan is awaited before the next step. The coordinator receives a record for each started step: its zero-based position in expanded execution order, outcome, and duration, including waits and the automatic scan. It retains a stopping hard failure and earlier soft failures; it does not record steps that never started. Result v1 does not yet include the source shared-step identity, and case/run outcome policy is calculated outside the dispatcher. A successful step can have an accessibility finding that makes its case fail under its configured policy.

## Try it

Trace a failed second step. Identify the error's index and explain why the third step does not run or appear in the result. Include a soft failure before the hard failure and explain what is retained.

## You are ready when

- You can describe dispatch order and failure context.
- You know where automatic scanning fits in the sequence.

[← Previous: assertions](05-assertions.md) · [Course outline](../README.md) · [Next: case preparation →](07-case-preparation.md)
