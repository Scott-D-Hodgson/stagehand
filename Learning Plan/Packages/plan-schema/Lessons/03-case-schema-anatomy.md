# Lesson 3: Anatomy of the case schema

> “How does a case describe one test without mixing up its settings, inputs, and actions?” — Casey “Case Cartographer” Chen, Developer

[← Previous: plan schema anatomy](02-plan-schema-anatomy.md) · [Course outline](../README.md) · [Next: validation →](04-validation.md)



A case is one ordered test. It carries the information needed to run that test, while the plan supplies the wider run context.

```mermaid
flowchart TD
    C[Case document] --> M[Metadata]
    C --> O[Options]
    C --> D[Data sets]
    C --> V[Variables]
    C --> S[Steps]
    M --> MI[version and id]
    O --> OI[settings: browser and accessibility overrides]
    D --> DI[Base and named case data sets]
    V --> VI[Case-level reusable values]
    S --> A[Recognised step actions]
    A --> AI[navigate, click, type, fill, selectOption, assertions, shared-step call]
```

- **Metadata** is `version` and `id`. The ID distinguishes this case from the others referenced by its plan.
- **Options** live in `settings`. They include supported case-level browser and accessibility overrides, and a `retryCount` contract; they do not change run-wide headless mode or locale.
- **Data sets** contain a base `default` set and optional named sets. A selected named set layers over `default`.
- **Variables** are case-level inputs. A step can replace one; a selected data set can take precedence over one with the same name.
- **Steps** are the ordered browser instructions. The schema uses `oneOf` to require one recognised action shape per step. A shared-step call is a marker that becomes ordinary steps during later preparation.

`settings.retryCount` is the maximum number of **additional** attempts: `2`
means up to three attempts, and an omitted value means zero retries. It must be
a non-negative safe integer. A separate `{ "action": "retryCheckpoint" }`
marker may appear more than once in a Case or shared group. These shapes are
valid in the schema, but the runner currently rejects positive retry counts and
checkpoints before browser work; it does not perform retries yet.

## Try it

Open `case-v1.schema.json`. Compare a Navigate Step and an Assert text Step.
Navigate requires a `protocol` of `http://` or `https://` and a separate `url`
address or variable reference. The schema checks the protocol's shape; semantic
and preparation checks handle the address and resolved variable type.
Identify their shared `waitableStep` rules and the unique rules for navigation
and expected text.

## You are ready when

- You can locate a case's metadata, settings, data sets, variables, and steps.
- You can explain why a step must match one recognised action shape.
- You can distinguish a shared-step call marker from a browser action.
- You can explain why a valid retry contract does not yet imply executable retries.

[← Previous: plan schema anatomy](02-plan-schema-anatomy.md) · [Course outline](../README.md) · [Next: validation →](04-validation.md)
