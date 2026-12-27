# Lesson 7: Variables

> “How are reusable values named, selected, and safely placed into a case step?” — Victor “Variable Virtuoso” Vega, Developer

[← Previous: bundle validation](06-bundle-validation.md) · [Course outline](../README.md) · [Next: data sets →](08-data-sets.md)



A variable is a named input. It lets an author reuse a value such as an email address, quantity, or true/false value without copying it into every step.

## Names and ordinary values

Use `{{name}}` inside a supported plain-text Step field to refer to a
variable. Names are case-sensitive, so `email` and `Email` differ. To
write literal double delimiters, double them: `{{{{email}}}}` represents
literal `{{email}}`. Old `{ "var": "email" }` Step values are not valid.

`parseVariableTemplate` parses the syntax without resolving values.
`resolveVariableTemplate` applies scope and locale precedence, a supplied
run date, and the caller's protected-value policy. Step preparation uses the
resolver together with the locator and navigation helpers. Selector tokens
are limited to supported quoted positions, URL tokens are encoded by component,
and environment-backed values are forbidden in locators and URLs. See the
[package reference](../../../../packages/plan-schema/README.md).

A field can contain several tokens, such as `Hello {{first}} {{last}}`.
For assertions, preparation first chooses the matching assertion locale or its
default string; it then resolves each token with the winning variable's locale
or default. The editor can suggest variable names as the author types, and
card previews identify individual replacements without exposing environment
values.

A scalar variable has a required `default` and may have locale-specific values. All values in one scalar definition must have the same basic type.

Scalar and Date definitions may also have a non-blank `description`. It is
human-readable metadata and does not change how a value is resolved. The shared
schemas accept older definitions without it; the web editor requires it when
creating a Plan variable or applying edits to its default.

| Type | What it represents | Example definition |
| --- | --- | --- |
| String | Text such as an email address or URL. | `{ "default": "tester@example.invalid" }` |
| Number | A numeric value such as a quantity. | `{ "default": 3 }` |
| Boolean | A true/false choice such as a feature flag. | `{ "default": true }` |

Inside a plan, case, or step, the definitions sit under a `variables` property:

```json
{
  "variables": {
    "email": { "default": "tester@example.invalid" },
    "quantity": { "default": 3 },
    "showHints": { "default": true }
  }
}
```

When a number or boolean is used in a text destination such as `type.text` or an assertion's expected text, preparation converts it to text. Otherwise, its type is preserved.

Variable references are supported only in specified step fields. A Case's
`settings.retryCount` requires a literal number; it cannot reference a variable.

## Locale values

Date variables can be defined in the shared schemas with a `type` of `date`,
and prepared for execution; the editor can also author them. The standalone
`resolveDateValue` helper accepts an explicit run date, applies a day offset,
and selects an exact-match locale format. For example, a supplied Today of
`2026-12-05` plus 29 days formats as `01/03/2027` with `MM/dd/yyyy`.
The caller must supply the date; the helper does not read the clock or prepare
step values by itself; variable preparation invokes it with the run date. The
editor accepts valid ZIP imports containing Date variables. See the
[package reference](../../../../packages/plan-schema/README.md)
for its initial token limits and the remaining integration work.

`locales` lets one definition supply a different same-type value for a run locale:

```json
{
  "default": "Sign in",
  "locales": { "fr-CA": "Ouvrir une session" }
}
```

For a `fr-CA` run, the example selects `Ouvrir une session`; other locales use `Sign in`. If a narrower definition wins by scope, it replaces the complete broader definition. Its locale map is not merged with the broader one.

## Protected environment values

A text definition may use a protected environment reference instead of literal text:

```json
{ "default": { "env": "TEST_PASSWORD" } }
```

This stores only the environment-variable name in JSON. Number and boolean definitions cannot use this form. `resolveEnvironmentValue` looks up only the selected name in a caller-supplied map: an empty value counts as supplied, while a missing name fails clearly. It does not read `process.env`. When preparation uses that map, it returns the resolved value separately so a caller can redact retained evidence.

## Scope and selection

The narrowest definition wins: step, selected data set, case, then plan. `resolveVariable` selects the winning definition, chooses its locale value or default, and `prepareCaseStep` or `prepareCase` places the value into a detached copy of the supported step field.

```mermaid
flowchart TD
    R[Variable reference] --> S{Step defines it?}
    S -->|yes| T[Step variable]
    S -->|no| D{Selected data set defines it?}
    D -->|yes| DS[Selected data-set variable]
    D -->|no| C{Case defines it?}
    C -->|yes| CV[Case variable]
    C -->|no| P[Plan variable]
    T --> L[Choose locale value or default]
    DS --> L
    CV --> L
    P --> L
    L --> X[Prepare detached step]
```

The checks are ordered, not combined: a data-set definition is considered only when no step definition exists, and so on.

## Try it

Define `greeting` at plan and case scope with different locale maps. Predict the value for `fr-CA` when the case definition has no `fr-CA` entry. Then define `attempts` as a number and predict its prepared value in a `type` step.

For `{{greeting}} from {{place}}`, identify the two independently resolved
values. Explain how to write the literal text `{{greeting}}` and why an
environment-backed value cannot be inserted into a locator or Navigate URL.

Separately, predict the date helper's result for the example above when the
offset is zero. Explain why preparation needs a supplied run date for Today.

## You are ready when

- You can state the case-sensitive naming rule and recognise a variable token in text.
- You can distinguish string, number, and boolean definitions.
- You can explain same-type locale variants and whole-definition replacement.
- You can distinguish a protected environment reference from a literal text value.
- You can state the scope order and explain why the first match wins.
- You can explain the roles of the date helper, variable preparation, and run date.

[← Previous: bundle validation](06-bundle-validation.md) · [Course outline](../README.md) · [Next: data sets →](08-data-sets.md)
