# Lesson 48: Click, Fill, and Type Step model boundaries

[Previous: Step descriptions](47-step-descriptions.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)

The authored `ClickStep`, `FillStep`, and `TypeStep` types are exported by
`@stagehand/plan-schema`. They describe portable plan fields: an action, a
locator, and optional description, waits, variables, timeout, and scrolling
settings. Fill and Type also include a literal or variable reference. Their
declarations are maintained alongside the JSON Schema; they
are not generated from it. Runtime validation remains necessary for imported
JSON. The Step definitions live under `src/steps`; the shared `Locator` and
`Wait` definitions each live in their own file under `src/types`.

The web editor's `FillStepDraft` identifies a Fill action while allowing its
other fields to be incomplete or unrecognised. This allows recovery data to be
retained without claiming it is a valid authored Step. The Fill page and card
receive a draft, while `FillStepForm` represents the dialog's editable fields.
After validation, the dialog emits an authored `FillStep`. The page sends a
replacement draft to its parent, and Apply retains the existing document and
recovery boundary. Type and Click follow the same pattern with their own draft
and form types. Fill and Type use shared interaction controls.

The runner's Fill and Type Steps are separate execution representations: their
values are resolved to strings before execution. Do not use those types to
describe authored variable references. Click has a separate runner type too,
although it has no text value to resolve. Other Step types have not yet been
migrated to this pattern.

The editor tests check draft identification and a typed authored example
against the runtime schema. Browser tests create and edit Click, Fill, and Type
Steps through their dialogs, cards, and pages; the Type check also exercises a
variable reference and export, and the Click check covers retained settings.
They use Bootstrap doubles and do not replace a manual
review of real dialogs, invalid recovered data, or every locator and variable
combination. The owner reported the tests passed after the shared type-file
move, and reported all requested checks passed for the Click refactor.

## Try it

Find `FillStep`, `FillStepDraft`, `FillStepForm`, and their Click and Type
equivalents in the source. Trace a Step through the dialog's Save event and the
page's Apply action.
Compare an authored variable reference with the resolved runner value, then
explain why a recovered draft cannot simply be asserted to be valid.

## You are ready when

- You can locate the authored, draft, form, and execution representations.
- You can describe where runtime validation is needed and why.
- You can explain which parts of the editor have and have not been migrated.

[Previous: Step descriptions](47-step-descriptions.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)
