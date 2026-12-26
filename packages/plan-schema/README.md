# Plan schema

This package publishes the initial versioned JSON Schema definitions and runtime schema validators for Stagehand plans and case files. The schemas use JSON Schema Draft 2020-12; each document's integer `version` is Stagehand's own contract version.

The exported `parseVariableTemplate` helper parses the agreed future plain-text
variable syntax: `{{name}}` is a token, `{{{{` and `}}}}` produce literal
double delimiters, and single braces and dollar signs are literal. It reports
malformed tokens and their zero-based UTF-16 offsets without resolving values.
Names are case-sensitive, non-empty, untrimmed, and cannot contain braces in
this grammar. Existing schemas also permit names with braces; such names cannot
be expressed as tokens in this grammar.
Parsing is single-pass: escaped tokens become literal text parts and are not
reparsed. This helper is not yet connected to validation, the editor, or runner;
existing `{ "var": "name" }` references and literal strings retain their current
behaviour until later slices integrate the new contract.
The current Case schema's `textOrVariableReference` definition and matching
TypeScript unions are therefore transitional. They are planned for removal
when the consuming editor, validation, and execution paths move to tokenized
strings together.

```ts
import { parseVariableTemplate } from "@stagehand/plan-schema";

const parsed = parseVariableTemplate("Reserve {{office}}");
// parsed.parts contains literal text and the case-sensitive variable name when valid.
```

The owner reports that the plan-schema tests passed for this parser slice.

The separate `resolveVariableTemplate` helper builds on the parser and existing
variable resolver. It returns ordered literal and resolved variable parts, the
combined value, and the protected values a caller must redact. It respects
Step, selected data-set, Case, and Plan precedence, locale values, and an
explicit Today value for dates. Callers must choose whether protected values
are allowed and provide any needed environment map; failures do not return a
partially resolved value. Resolved values and parts may contain secrets and
must not be logged. This helper does not perform CSS/XPath escaping or URL
encoding, and it is not yet connected to validation, the editor, or runner.
The owner reports that the plan-schema tests passed for the resolver slice.

`resolveLocatorTemplate` is a separate, standalone locator foundation. It
resolves Role accessible names, Labels, and CSS/XPath `innerText` directly;
the Role identifier itself must remain fixed. Tokens in CSS selectors must be
inside quoted strings outside comments and cannot follow an unfinished CSS
escape. Their values are encoded as CSS string data. Tokens in XPath selectors
must be inside quoted strings; the helper constructs XPath string expressions
that preserve inserted quotes as data. Unsupported positions, unrepresentable
selector characters, malformed tokens, missing variables, and protected
variables return field-specific failures. Environment-backed variables are
always forbidden in locator fields. The helper does not validate the complete
selector or locate an element, and it is not connected to the editor, runner,
or plan validation. The owner reports that the plan-schema and separate CLI
Chromium tests passed for this slice; the browser check uses a synthetic value
containing quotes and selector-like characters.

`resolveNavigationTemplate` is a standalone Navigate URL foundation. It keeps
the HTTP/HTTPS protocol separate, resolves tokens with protected values
forbidden, and percent-encodes inserted path, query, and fragment components.
An authority token must represent the entire ASCII DNS hostname or canonical
IPv4 hostname; a literal numeric port may follow. Partial hostnames, IPv6
address tokens, tokens in credentials or ports, token-created dot path
segments, and tokens that split a percent escape are rejected. The final
address is checked as an HTTP/HTTPS URL without credentials. The owner reports
that the plan-schema and CLI Chromium tests passed in the development container.
This helper is not yet connected to plan
validation, the editor, or the runner.

Each shared-step group requires a non-blank description in the plan's
`sharedStepsDescriptions` object under the same group ID. The shared runtime
validator checks that every group has an entry. Existing plans with shared
groups need descriptions added before they can be validated or imported.

Plans and Cases may include an optional non-empty `name` for human-readable
display. Their `id` remains required and retains its existing identity role;
documents without a name remain valid. They may also include an optional
non-empty plain-text `description`. Every Step, including shared-Step references
and retry checkpoints, requires a plain-text description containing at least one
non-whitespace character. Existing v1 plans without Step descriptions must be
updated before validation or execution. Locator, Page-state, Delay, and clock-time waits also
accept an optional non-empty plain-text description.

Scalar, environment-backed, and Date variable definitions may include a
`description` containing at least one non-whitespace character. This metadata
is optional in both Plan and Case schemas, including data-set and Step variable
definitions, so older definitions without it remain valid. The web editor
requires a description for new Plan variables and when applying their default
edits; descriptions do not affect variable resolution.

The package also exports authored `AssertHtmlStep`, `AssertTextStep`, `AssertValueStep`, `ClickStep`, `FillStep`,
`NavigateStep`, `SelectOptionStep`, and `TypeStep` TypeScript types. They include waits and
optional settings; all except Navigate have locators. Fill, Type, Navigate,
and Select option accept literal or variable-reference values. The three assertions use
the exported `ExpectedValue` object, whose default and locale entries can be
literals or variable references. Select option requires exactly one of Value or Label.
These types describe portable plan data; runtime
validation is still required for imported JSON. The runner's resolved execution
types are a separate boundary.
The `src/locators` directory contains individual `RoleLocator`, `LabelLocator`,
`CssLocator`, and `XPathLocator` authored types. They and the existing `Locator`
union are exported for consumers. The self-contained Case JSON Schema has a
separate reusable definition for each locator variant, referenced by both Step
targets and Locator Waits. Imported values still need runtime validation.
Locator Waits use separately exported CSS, XPath, Role, and Label authored
types and separate schema definitions, while retaining the existing `waitFor`
JSON shape. CSS and XPath locators can additionally contain a non-blank `innerText` string.
The runner compares the element's actual `innerText` exactly and case-sensitively
after collapsing whitespace and trimming both values; it then requires one
matching element. Role and Label locators do not accept this condition. The
editor supports authoring the condition in Locator Waits and Click, Fill, Type,
Select option, Assert text, Assert HTML, and Assert value Steps. Unsupported conditioned targets retain their read-only safeguard.
The authored `RetryCheckpointStep` type represents the checkpoint marker and its
required description; it has neither a locator nor wait settings.
The authored `SharedStepsReference` type represents a group identifier and a
required description; it calls a shared group rather than copying its steps.
The individually named `CssLocatorWait`, `XPathLocatorWait`, `RoleLocatorWait`,
`LabelLocatorWait`, `DelayWait`, and `PageStateWait` types describe the existing
Step Before/After wait contract, including the optional v1 Delay timeout. The
former aggregate `LocatorWait` TypeScript export has been removed; consumers
should use the individual types.
`ClockTimeWait` adds `waitUntil` in 24-hour `HH:mm` or `HH:mm:ss` format,
with optional `timeZone` (`local` or `plan`) and `past` (`immediate` or
`nextDay`). The defaults are `local` and `immediate`. Selecting `plan` requires
the Plan's browser time zone at execution. The editor supports authoring and
editing this Wait type and requires that Plan setting when Plan time is chosen.
The TypeScript declarations are maintained alongside the JSON Schema rather
than generated from it, so changes to either must keep them aligned.

Import the schemas from the package's single public entry point:

```js
import { planSchemaV1, caseSchemaV1 } from "@stagehand/plan-schema";
```

Validate unknown input with the package's public helpers. Invalid input returns
an issue list instead of throwing:

```ts
import { validatePlan } from "@stagehand/plan-schema";

const result = validatePlan(input);
if (!result.valid) {
  for (const issue of result.issues) {
    console.error(issue.path, issue.keyword, issue.message);
  }
}
```

Validation reports whether the input matches the corresponding JSON Schema. It
does not determine whether steps can run.

Match case references to relative file names before reading their contents:

```ts
import { matchCaseReferences } from "@stagehand/plan-schema";

const result = matchCaseReferences(plan, ["cases/sign-in.json"]);
if (!result.valid) {
  for (const issue of result.issues) {
    console.error(issue.path, issue.keyword, issue.message);
  }
}
```

The matcher compares paths case-sensitively, normalizes `.` segments and
repeated `/`, and reports duplicate references after normalization. A failed
match can still include the references that did match. It only compares the
plan's references with supplied relative file names: it does not read or parse
case files, check canonical filesystem containment or follow links. The
Node-side loader must resolve the original plan reference for its containment
check and read the target it checked; it must not rely on the normalized match
key for filesystem safety.

After matching and parsing the referenced files in plan order, validate the
complete bundle:

```ts
import { validatePlanBundle } from "@stagehand/plan-schema";

const result = validatePlanBundle(plan, parsedCases);
if (!result.valid) {
  for (const issue of result.issues) {
    console.error(issue.path, issue.keyword, issue.message);
  }
}
```

`validatePlanBundle` checks the plan, requires one parsed case per plan
reference, validates each case schema, and checks case IDs and data-set names
are unique within the plan. Supply parsed cases in the same
order as `plan.cases`. Case-file
schema issue paths use `/caseFiles/{index}/...`, where the index maps back to
the corresponding plan reference. This function does not perform path
matching, file loading, JSON parsing, or canonical filesystem containment.

Every supported action and assertion Step may include ordered `before` and
`after` wait lists. The schema validates their Locator, Page-state, Delay, and clock-time
items; runner-core defines their execution order. Navigate always completes at
`domcontentloaded`; authors use an After Page-state wait when later completion
is required.

Run the package checks with `npm test --workspace @stagehand/plan-schema`. This builds the package and runs Node's built-in test runner against the public package entry point. The build emits JavaScript and TypeScript declarations under the ignored `dist/` folder.

The package keeps [`src/index.ts`](src/index.ts) as its single public entry point. Its implementation is grouped by responsibility: [`src/validation/`](src/validation/) contains schema and semantic validation, [`src/references/`](src/references/) contains case-reference matching, and [`src/variables/`](src/variables/) contains variable resolution and case preparation. [`src/json.ts`](src/json.ts) holds the small JSON-object and JSON Pointer helpers shared across those areas. These internal modules are not additional package entry points; consumers should continue importing from `@stagehand/plan-schema`.

See the [plan example](examples/checkout-plan.json), its [referenced case](examples/cases/sign-in.json), the [action and assertion example](examples/cases/action-contract.json), and the [shared-step plan](examples/shared-step-plan.json) with its [calling case](examples/cases/shared-step-call.json).

A Case may specify `settings.retryCount` as a non-negative safe integer: it is
the maximum number of additional attempts, and omission means zero. A
`{ "action": "retryCheckpoint" }` step marks a retry starting point; multiple
checkpoints are allowed in a Case or its shared-step groups. The runner supports
retries in an existing session and restarts from the beginning in a replacement
session if the page closes or Chromium disconnects. The editor supports Case
retry counts and checkpoints in Cases and shared-step groups.

A Case can opt into per-attempt IFTTT notifications with
`settings.notifications.ifttt`, containing an `event` name and a `keyEnv`
environment-variable name. The schema accepts letters, digits, underscores,
and hyphens in event names and conventional environment-variable names; it
does not accept a webhook key in the Case document. Runner plan execution
resolves the key separately and handles delivery.

Date variables use an explicit type, a static calendar date or `today`, a
format, an optional signed calendar-day offset, and optional locale formats:

```json
{ "type": "date", "base": "today", "offsetDays": 29, "format": "MM/dd/yyyy", "locales": { "fr-CA": "yyyy-MM-dd" } }
```

The schemas accept Date definitions at plan, case, data-set, and step scope.
Validation checks the date, safe integer offset, format syntax, and locale keys.
Preparation resolves referenced Date variables using the supplied run date and
effective locale. A Today-based variable needs a caller-supplied `today` value;
invalid or out-of-range results fail preparation. The editor accepts valid ZIP
bundles containing Date variables through its normal validation boundary.

`resolveDateValue` is a standalone calendar-date helper. The caller supplies
`today` as `YYYY-MM-DD`, a static date or
`today` as the base, a locale, and a default format; an optional signed integer
offset and locale-to-format map adjust the result. Locale tags are canonicalised
before exact matching. It supports `yyyy`, `MM`, and `dd` tokens and spaces,
slashes, periods, commas, and hyphens as separators; all three tokens must occur.
It returns a formatted string or a failure. The caller is responsible for
capturing the local run date. Runner plan preparation captures the machine's
local date once and shares it across Cases. CLI runs also reuse that date when
preparing result-file redaction values. The editor can author Date variables
and import and export valid bundles containing them.

Plan defaults are inherited by cases. A case may override its viewport, time zone, and accessibility settings, and explicit CLI settings will take precedence when execution is implemented. Headless mode is run-wide because it is selected when Chromium launches; locale is also run-scoped. Browser time zone is a separate setting. A plan, case, or case step may contain named, non-empty, case-sensitive variable definitions. Scalar definitions have a required text, number, or boolean `default` value and optional locale values of the same type; Date definitions use the separate typed form shown above. A case `dataSets` object may contain a required `default` base set and optional named sets. Selecting a named set layers its supplied definitions over that base, so it needs only the values that differ. Bundle validation rejects duplicate named keys across cases. `selectCaseDataSet` returns the base set or layers an explicit per-case selection from the supplied bundle collection; it rejects an unknown name before browser work begins. The selected definitions take precedence over same-named case definitions but remain below step definitions. A plan may declare `sharedSteps`, keyed by stable IDs; a case calls one with `{ "action": "sharedSteps", "id": "signIn", "description": "Sign in" }`. Validation rejects unknown calls, nested calls, and private variable definitions within shared steps. `expandCaseSharedSteps` replaces calls with detached steps and retains the calling case-step index, shared-step ID, and inner-step index. `prepareCaseSharedSteps` resolves those steps using the calling case/data-set context, validates the expanded case, and returns the same identity metadata. Neither helper executes a browser step. A case step may use a whole-field `{ "var": "name" }` reference for `navigate.url`, `type.text`, `fill.value`, `selectOption.value` or `label`, and assertion expected/associated-label values. `prepareCaseStep` creates a detached step with those supported references replaced and scalars converted to text for their text destinations; Navigate rejects Boolean, numeric, and Date definitions. `prepareCase` prepares every step without shared-step expansion. Preparation can resolve protected values from the caller-supplied environment map; these helpers do not read the process environment or start a browser.

Text variable defaults and locale variants may use `{ "env": "NAME" }`, which stores only an environment-variable name. Number and boolean definitions remain scalar-only. `resolveVariable` preserves a selected environment reference rather than reading it. `resolveEnvironmentValue` then looks up only that selected name in a caller-supplied map; an empty value is supplied, while missing or inherited-only names fail without exposing a value. It does not read `process.env`. When that map is supplied to `prepareCase` or `prepareCaseSharedSteps`, environment values are converted for their supported text destinations and returned separately for a caller-owned redaction boundary. Browser integration, direct process-environment access, and result production remain outside this package.

The initial browser type is `chromium`, representing Playwright-managed Chromium. Other browser types are rejected by the plan and case schemas until support is added. The agreed defaults are headless mode, a 1280 by 720 CSS-pixel viewport, the `UTC` time zone, and the run-wide `en-CA` locale. Headless mode and locale cannot be overridden by a case. Accessibility scanning and failing on violations are both disabled by default; plan settings can be overridden by case settings. The schemas publish these defaults as annotations but do not insert them into validated input. Applying effective defaults belongs to runner/editor consumers.

The schemas accept optional `defaults.accessibility.tags` on plans and `settings.accessibility.tags` on cases. Values are arrays of unique, case-sensitive tag strings from the pinned axe-core 4.14.0 catalogue; unknown tags, duplicates, wrong types, whitespace changes, and incorrectly cased tags are rejected. Validation leaves the input unchanged and does not enable scanning or apply settings inheritance.

| Case tag value | Agreed effective scope for future execution |
| --- | --- |
| Omitted, including an omitted accessibility/settings object | Inherit the plan list. If the plan also omits tags, use axe defaults without tag restriction. |
| `[]` | Replace the plan list with no tag restriction, using axe defaults. |
| Non-empty list | Replace the whole plan list; assess rules matching any selected tag. |

At plan scope, omitted tags or `[]` mean axe defaults without a tag filter. This does not force-enable experimental/disabled rules. Tag configuration is independent of `enabled` and `failOnViolation`, and different from the rule `tags` on findings. Exact CLI flags and scanner application remain future work under [TE-010](../../Planning/Backlog/technical-enablers/te-010-axe-integration.md#accepted-scan-scope-option).

The [checkout plan](examples/checkout-plan.json) selects `wcag2a` and `wcag2aa`. Its sign-in case omits tags (inheritance), while the [action example](examples/cases/action-contract.json) explicitly supplies `[]` (clearing). Both cases still disable scanning. The two standalone schemas each contain the same `$defs.axeTag` inventory, collected from axe-core 4.14.0 `getRules()`, including tags on disabled rules. When upgrading the pinned engine, refresh both inventories and review the accepted tag set. Plan-schema does not load axe or Playwright at runtime.

For the Navigate protocol update, development-container checks passed 77 plan-schema, 17 plan-engine, and 183 runner-core tests. The previously reported result-model suite had 25 passing tests and was not rerun for this change. These are mocked/unit checks; actual Chromium/axe assessment remains deferred until Stagehand has a project-owned test site.

For manual inspection after installing the workspace dependencies, run this from the repository root using the installed engine:

```sh
node --input-type=module -e "import axe from 'axe-core'; console.log(axe.version); console.log(JSON.stringify([...new Set(axe.getRules().flatMap(rule => rule.tags))].sort(), null, 2));"
```

Review that version and sorted inventory against both schemas' `$defs.axeTag.enum` and their version comments. This command inspects the installed engine; it does not discover newer releases or regenerate files. Existing tests check that the two schema inventories agree, while their agreement with all 147 installed-engine tags was checked separately for this slice. That one-off comparison is not a persistent drift-monitoring check.

An upstream tag-update notification and catalogue-synchronisation mechanism is proposed under [TE-022](../../Planning/Backlog/technical-enablers/te-022-axe-tag-catalogue-update-detection.md). Until implemented, engine upgrades still require the manual inventory review/refresh described above.

The case schema validates the initial actions (`navigate`, `click`, `type`, `fill`, `selectOption`) and assertions (`assertText`, `assertHtml`, `assertValue`), their required fields, locator shape, bounded wait-list item shape, timeout/delay values, variable-definition/reference/data-set shapes, and Navigate steps with a separate HTTP/HTTPS protocol and address. An optional plan `defaults.timeout`, optional case `settings.timeout`, and optional supported step `timeout` are positive whole milliseconds. Runner-core resolves mapped run, case, and step values in step, case, plan order before applying its built-in fallback; wait-list item timeouts remain independent. A reference is permitted only in the agreed action and assertion fields; locators, waits, settings, and other fields remain literal. Relative literal navigation URLs are not supported because there is no `baseURL` setting; adding relative URL support is deferred for future consideration. Runtime checks combine the protocol and literal address and require a valid host, canonicalize expected-value and variable locale keys while rejecting invalid or duplicate-equivalent keys, and reject duplicate data-set names in one case. Validation does not execute actions, resolve variables, select data sets, determine whether a locator matches a page, apply retries, or guarantee that the plan is ready to run. The matcher does not read or parse case files or enforce canonical filesystem containment. `validatePlanBundle` checks parsed case schemas, duplicate case IDs and data-set names, and default-data-set names, and known incompatible Navigate variable types, but not complete variable resolution or execution readiness. The Node-side `plan-engine` package handles loading and filesystem containment; remaining execution checks belong to later implementation milestones.

When an assertion or associated-label default is a variable reference, preparation uses that variable's locale values and ignores any assertion-specific locale overrides retained in imported documents. A literal default can still use assertion-specific locale overrides.

For example, a Navigate step may use `{"action":"navigate","description":"Open the page","protocol":"https://","url":"example.test/path"}` or put a whole-field variable reference in `url`. The protocol is required and is not part of the address or variable value. Existing v1 plans containing complete URLs need to be updated. Bundle checks reject known Boolean and Number references, including shared-step and data-set contexts; preparation also rejects an incompatible resolved value and validates the combined address.

Third-party licence information for Ajv and its dependencies is recorded in the repository's [third-party notices](../../THIRD-PARTY-NOTICES.md). The transitive dependency `fast-uri` uses BSD-3-Clause; its licence has been reviewed and accepted for use in Stagehand.
