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
    M --> MI[version, id, optional name and description]
    O --> OI[settings: browser and accessibility overrides]
    D --> DI[Base and named case data sets]
    V --> VI[Case-level reusable values]
    S --> A[Recognised step actions]
    A --> AI[navigate, click, type, fill, selectOption, assertions, shared-step call]
```

- **Metadata** includes required `version` and `id`, plus an optional non-empty `name` and `description`. The ID distinguishes this case from the others referenced by its plan; the name supplies a readable label and the plain-text description provides context without replacing that identity.
- **Options** live in `settings`. They include supported case-level browser and accessibility overrides, and a `retryCount` contract; they do not change run-wide headless mode or locale.
- **Data sets** contain a base `default` set and optional named sets. A selected named set layers over `default`.
- **Variables** are case-level inputs. A step can replace one; a selected data set can take precedence over one with the same name.
- **Steps** are the ordered browser instructions. The schema uses `oneOf` to require one recognised action shape per step. A shared-step call is a marker that becomes ordinary steps during later preparation.

Each recognised Step requires a non-blank `name` and plain-text `description`,
including retry checkpoints and shared-step calls. The same contract is used
when validating Steps in shared groups. Each Wait type also accepts an optional
non-empty plain-text description.
The public authored `AssertHtmlStep`, `AssertTextStep`, `AssertValueStep`, `ClickStep`, `FillStep`, `NavigateStep`,
`SelectOptionStep`, and `TypeStep` TypeScript types model their contracts.
Supported values and locator fields use plain strings that can contain variable
tokens. Select option requires exactly one of
Value or Label. The three assertion types use the shared `ExpectedValue` type
for their defaults and optional locale entries, including Assert value's optional
associated-label expectation. The four individual locator types live in
`src/locators`, `ExpectedValue` lives in `src/types`, and Wait types live in
`src/waits`. The Case JSON Schema references individually named locator
definitions for both Step targets and Locator Waits. The TypeScript declarations
are maintained beside the JSON Schema and do not replace runtime validation of
unknown data. The runner's
resolved types serve a separate execution boundary.
CSS and XPath locators may include a non-blank `innerText` condition; Role and
Label locators do not accept it. The runner applies exact, case-sensitive
matching after whitespace normalization. This condition does not add HTML
matching or locale-specific values.
The exported `CssLocatorWait`, `XPathLocatorWait`, `RoleLocatorWait`, and
`LabelLocatorWait` types each use the corresponding authored locator type.
Their separate Case schema definitions retain the existing `waitFor` JSON
shape. `DelayWait` and `PageStateWait` describe the other non-clock Waits.
The previous aggregate `LocatorWait` TypeScript export is no longer provided;
consumers use the individual types.
`ClockTimeWait` describes the 24-hour target and optional zone and past-time
choices. Selecting Plan time requires a configured Plan browser time zone at
execution; the editor can author this Wait type and checks that the Plan time
zone is configured when it is selected.
The public `RetryCheckpointStep` type describes the marker and its required
name and description; it does not include a locator or waits.
`SharedStepsReference` describes a group identifier and required name and description;
the marker references a shared group instead of embedding its Steps.

`settings.retryCount` is the maximum number of **additional** attempts: `2`
means up to three attempts, and an omitted value means zero retries. It must be
a non-negative safe integer. A separate `{ "action": "retryCheckpoint", "name": "Retry", "description": "Retry from here" }`
marker may appear more than once in a Case or shared group. Plan execution can
retry within an open session or restart from the Case beginning after a closed
page or disconnected browser is replaced.

An optional `settings.notifications.ifttt` object contains an `event` and
`keyEnv`: the latter is the name of the environment variable holding the
webhook key, not the key itself. Schema validation checks the configuration's
shape; runner-core owns sending notifications and reporting delivery failures.

## Try it

Open `case-v1.schema.json`. Compare a Navigate Step and an Assert text Step.
Navigate requires a `protocol` of `http://` or `https://` and a separate `url`
address containing optional variable tokens. The schema checks the protocol's shape; semantic
and preparation checks handle the address and resolved variable type.
Identify their shared `waitableStep` rules and the unique rules for navigation
and expected text.
Find the IFTTT setting and explain why a literal key is not a permitted field.

## You are ready when

- You can locate a case's metadata, settings, data sets, variables, and steps.
- You can explain why a step must match one recognised action shape.
- You can distinguish a shared-step call marker from a browser action.
- You can explain the current retry execution and session-replacement boundary.
- You can distinguish a webhook key's environment-variable name from the key itself.

[← Previous: plan schema anatomy](02-plan-schema-anatomy.md) · [Course outline](../README.md) · [Next: validation →](04-validation.md)
