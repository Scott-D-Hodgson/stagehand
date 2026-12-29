# Lesson 13: Assert-text authoring

> “A clear expectation turns a check into a useful test.” — Mira Chen, Test Engineer

[← Previous: Select-option authoring](12-select-option-authoring.md) · [Course outline](../README.md) · [Next: Assert-HTML authoring →](14-assert-html-authoring.md)

An Assert text step compares a target’s visible text with an expected value.
The current editor authors this shared-contract shape:

```json
{
  "action": "assertText",
  "name": "Check welcome",
  "description": "Check the welcome text",
  "locator": {
    "role": "heading",
    "name": "Welcome"
  },
  "expected": {
    "default": "Welcome"
  }
}
```

## A deliberate expectation boundary

The dialog offers Role/Accessible-name, CSS, XPath, and Label targets. The
selected target and Expected text are required; Accessible name is optional
for Role. Each required field shows its localized feedback only after its own
blur or an attempted save. This keeps the first view calm while still making
an incomplete assertion clear before it reaches the case draft.

The creation dialog and Step page save `expected.default` as a string. It can
combine literal text and variable tokens such as `{{welcome}}`; the editor
offers inline completion while typing. Apply stores the authored string rather
than copying resolved values into the assertion.

The Locales section supports overrides that can also contain tokens. The active
assertion locale is selected first, then each token resolves using the variable's
locale or default. The Case card previews the result and identifies each
replacement on hover.

## Reuse and recovery

Assert text supports the same four locator types as Click, Fill, Type, and
Select option. The Step page keeps target edits local until Apply, and the Case
card summarizes the selected locator. Expected text remains an Assert-text
concern, so its input and feedback belong to the assertion dialog. CSS and
XPath targets can include optional inner text in the dialog or Step page. This
condition identifies the target separately from the assertion expectation.
An empty value removes it; whitespace-only text is invalid. Changing the
selector preserves the condition, and the Case card shows it.

The owner reported all requested tests passed. Browser coverage exercises
locator changes, inner-text validation, Step-page editing, creation, ZIP export, and
a variable-backed expectation. The owner reported all tests passed for this
slice. Manual recovery and bilingual visual checks remain outstanding.

The nested locator and `expected.default` are copied into the plain recovery
snapshot. Focused tests protect both detached draft copying and IndexedDB
autosave, preventing reactive state from crossing the storage boundary.

## Try it

Add an Assert text step for a heading named `Welcome`, with Expected text
`Welcome`. Blur each empty required field separately to observe its feedback.
Save the step and add a locale override. Enter a Plan-variable token on its
Step page and apply it. Confirm the override remains, change the Plan
locale, and inspect the Case card. Edit the step, clone it, then refresh and
restore to check that the default reference remains.
Try each target locator and verify the expectation and its variable reference
remain unchanged when only the target is edited. Add a CSS or XPath target
with inner text and verify it stays separate from the expected value, validates
on blur, and appears on the Case card after Apply.

## You are ready when

- You can identify the difference between the target’s Accessible name and its
  expected visible text.
- You know why the form saves `expected.default` rather than a raw text field.
- You can distinguish a literal default, a default variable reference, and the
  locale-override workflow described in Lesson 19.

[← Previous: Select-option authoring](12-select-option-authoring.md) · [Course outline](../README.md) · [Next: Assert-HTML authoring →](14-assert-html-authoring.md)
