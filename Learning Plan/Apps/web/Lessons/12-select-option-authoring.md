# Lesson 12: Select-option authoring

> “Let the interface make an invalid state difficult to express.” — Amara Singh, Quality Engineer

[← Previous: Fill-step authoring](11-fill-step-authoring.md) · [Course outline](../README.md) · [Next: Assert-text authoring →](13-assert-text-authoring.md)

A Select option step chooses an entry from a target control. The current editor
authors either a literal machine-readable Value:

```json
{
  "action": "selectOption",
  "name": "Select province",
  "description": "Choose a province by value",
  "locator": {
    "role": "combobox",
    "name": "Province"
  },
  "value": "ON"
}
```

Or it authors a literal visible Label instead:

```json
{
  "action": "selectOption",
  "name": "Select province",
  "description": "Choose a province by label",
  "locator": {
    "role": "combobox",
    "name": "Province"
  },
  "label": "Ontario"
}
```

## One selection form

The contract requires exactly one selection form. The dialog therefore offers
By value and By label modes rather than showing both fields together. Its
selected field is required, independently blur-gated, and the saved step
contains either `value` or `label`, never both. This is a useful authoring
pattern: when a contract has mutually exclusive alternatives, make that choice
explicit in the interface.

Either selection mode can use a string containing variable tokens. Apply stores
the authored string, such as `{{province}}`, in the chosen field. Data-set
authoring remains later M12 work.

## Shared target, separate selection

Select option supports Role/Accessible-name, CSS, XPath, and Label locators,
like Fill and Type. Its page shares their tokenized text form while retaining
its own Value-or-Label choice. The target's Label locator and the option's Label
selection are independent fields. The creation dialog also keeps the
selection mode specific to Select option. Click also supports all four target
types, as do Assert text, Assert HTML, and Assert value. CSS and XPath targets
can include an optional inner-text condition in the dialog or Step page. An
empty value removes it, whitespace-only text is invalid, and the Case card
shows it. The condition belongs to the target and is independent of the option
selection. Changing the selector preserves it; changing locator type replaces
the locator. Step-page edits remain local until Apply.

The owner reported all requested tests passed. Browser coverage exercises
locator changes, inner-text validation, Step-page editing, dialog creation, a
variable-backed selection, and ZIP export. The owner reported all tests passed
for this slice; manual recovery and bilingual visual checks remain outstanding.

The model refactor adds an authored `SelectOptionStep` type in plan-schema and
`SelectOptionStepDraft` and `SelectOptionStepForm` in the editor. The authored
type models Value and Label as mutually exclusive alternatives. The dialog
emits an authored object after validation; the card and page receive a draft,
and the page sends a replacement draft to its parent. Switching modes removes
the opposite field while preserving other Step settings. An incomplete recovered
draft remains distinct from a validated portable Step. [Lesson 48](48-fill-step-model-boundaries.md)
compares the model boundaries used by these action Steps.

## Data and recovery

The selected mode and nested locator are copied into the same plain recovery
snapshot as other authored steps. Focused checks cover copying a Label-based
step without retaining live nested data and autosaving a Value-based step.

## Try it

Add a Select option step for a combobox named `Province`. First choose By value
and save `ON`; then confirm cloning the card, edit the clone, switch to By
label, and save `Ontario`.
Blur an empty selection field in each mode to compare the localized feedback.
Enter a Plan-variable token in each selection mode and apply each change. Refresh
and restore the recovery copy, then inspect the cards to confirm each one
presents the selection form it saved. Try a Label target with a Label selection
and verify each can be changed independently. Add a CSS or XPath target with
inner text and verify the condition remains separate from the selected Value or
Label, is validated on blur, and appears on the Case card after Apply.

## You are ready when

- You can explain why a Select option step saves a Value or a Label, but not
  both.
- You can identify why locator fields are shared while the selection controls
  remain action-specific.
- You can distinguish a literal selection from a Plan-variable reference in
  either mode.

[← Previous: Fill-step authoring](11-fill-step-authoring.md) · [Course outline](../README.md) · [Next: Assert-text authoring →](13-assert-text-authoring.md)
