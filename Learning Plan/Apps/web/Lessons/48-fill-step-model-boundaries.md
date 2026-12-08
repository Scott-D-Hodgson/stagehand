# Lesson 48: Fill Step model boundaries

[Previous: Step descriptions](47-step-descriptions.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)

The authored `FillStep` type is exported by `@stagehand/plan-schema`. It
describes portable plan fields: an action, a locator, a literal or variable
reference, and optional description, waits, variables, timeout, and scrolling
settings. Its declaration is maintained alongside the JSON Schema; it is not
generated from it. Runtime validation remains necessary for imported JSON.

The web editor's `FillStepDraft` identifies a Fill action while allowing its
other fields to be incomplete or unrecognised. This allows recovery data to be
retained without claiming it is a valid authored Step. The Fill page and card
receive a draft, while `FillStepForm` represents the dialog's editable fields.
After validation, the dialog emits an authored `FillStep`. The page sends a
replacement draft to its parent, and Apply retains the existing document and
recovery boundary. Shared interaction controls still render the fields.

The runner's `FillStep` is a separate execution representation: its value is
resolved to a string before execution. Do not use that type to describe an
authored variable reference. Other Step types have not yet been migrated to
this Fill pattern.

The editor tests check draft identification and a typed authored example
against the runtime schema. A browser test creates and edits a Fill Step through
the dialog, card, and page. It uses Bootstrap doubles and does not replace a
manual review of real dialogs, invalid recovered data, or every locator and
variable combination.

## Try it

Find `FillStep`, `FillStepDraft`, and `FillStepForm` in the source. Trace a
literal Fill through the dialog's Save event and the page's Apply action.
Compare an authored variable reference with the resolved runner value, then
explain why a recovered draft cannot simply be asserted to be valid.

## You are ready when

- You can locate the authored, draft, form, and execution representations.
- You can describe where runtime validation is needed and why.
- You can explain which parts of the editor have and have not been migrated.

[Previous: Step descriptions](47-step-descriptions.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)
