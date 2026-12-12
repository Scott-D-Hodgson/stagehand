# Lesson 10: Type-step authoring

> “A good small form does one job clearly before it learns every clever trick.” — Theo “Textbox” Grant, Test Author

[← Previous: Click-step authoring](09-click-step-authoring.md) · [Course outline](../README.md) · [Next: Fill-step authoring →](11-fill-step-authoring.md)

A Type step tells the runner to enter text into a target. The current editor
authors this shared-contract shape:

```json
{
  "action": "type",
  "locator": {
    "role": "textbox",
    "name": "Email"
  },
  "text": "author@example.com"
}
```

The target can use Role with an optional Accessible name, CSS, XPath, or Label.
Type accepts a literal Text value or a Plan-variable reference. The selected
locator and Text have separate blur-gated messages. Locator changes on the Step
page stay local until Apply, and the Case card summarizes the selected target.

The Type page's **Use variable?** switch replaces the literal field with
selectable Plan-variable cards. The selected reference is stored as a whole
field, for example `{ "var": "email" }`; it is not text interpolation. The
cards preview the value for the Plan locale, while an environment reference
shows its name rather than a protected value. Apply commits the choice.

## Reuse after repetition

Type, Fill, and Select option support the same four locator types; Click
currently uses the constrained Role/Accessible-name target. Each dialog keeps its action-specific field
and validation state: Text for Type and Value for Fill. This is a useful middle
ground: common target behaviour has one owner, without hiding the meaningful
differences between actions.

The owner reported all requested tests passed for Type locator authoring. The
browser test covers locator changes, card editing, dialog creation, and ZIP
export with a variable-backed value. Manual recovery and bilingual visual
checks remain outstanding.

## Data and recovery

Like a Click step, a Type step includes a nested locator object. The editor
copies it into a plain value before IndexedDB autosave. Focused tests protect
both the detached draft copy and the autosaved Type representation, so edits to
a recovery snapshot cannot change the in-memory draft.

The model refactor adds an authored `TypeStep` type in the shared plan-schema
package and a `TypeStepDraft` and `TypeStepForm` in the editor. The dialog
emits an authored Type object after validation; the Type card and page receive
a draft, and the page sends a replacement draft to its parent. The draft can
retain incomplete data without claiming it is a valid portable Step. See
[Lesson 48](48-fill-step-model-boundaries.md) for the authored, draft, form,
and execution boundaries shared with Fill.

## Try it

Add a Type step for a textbox named `Email`, with literal text
`author@example.com`. Blur each empty required field separately and identify its
message. Save the valid step, then choose a Plan variable on the Type page and
apply it. Inspect the Case card, change the Plan locale, refresh the page, and
restore the local recovery copy.

## You are ready when

- You can identify the minimum valid Type-step fields in the current editor.
- You can distinguish a literal Type value from a whole-field variable
  reference and explain what Apply saves.
- You know why each required field needs its own validation state.

[← Previous: Click-step authoring](09-click-step-authoring.md) · [Course outline](../README.md) · [Next: Fill-step authoring →](11-fill-step-authoring.md)
