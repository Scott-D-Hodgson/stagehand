# Lesson 11: Fill-step authoring and field reuse

> “Reuse the parts that mean the same thing; name the parts that do not.” — Felicia “Form” Osei, Test Engineer

[← Previous: Type-step authoring](10-type-step-authoring.md) · [Course outline](../README.md) · [Next: Select-option authoring →](12-select-option-authoring.md)

A Fill step replaces the current value of a target field. The current editor
authors this shared-contract shape:

```json
{
  "action": "fill",
  "locator": {
    "role": "textbox",
    "name": "Email"
  },
  "value": "author@example.com"
}
```

This looks similar to Type, but its meaning is different: Type enters text in
sequence, while Fill supplies the field’s value. Its Value can be a literal or
a Plan-variable reference. The **Use variable?** switch opens the same
locale-aware card chooser used by Type. Apply saves a whole-field reference
such as `{ "var": "email" }`, rather than embedding the resolved value.
Data-set authoring remains later M12 work.

## Shared locator fields

Fill supports Role with an optional Accessible name, CSS, XPath, and Label
locators. Its creation dialog offers visible choices and remembers the last
selected type locally, defaulting to Role. The Case card summarizes the target.
The Fill page puts the required Description above accordion sections for Before
waits, Locator, Value, After waits, and feature-controlled Overrides. The Locator card opens a
dedicated page where the author can change its type and fields. A selector or
label must be non-empty, and changes remain local until Apply. CSS and XPath
targets can include optional inner text in the dialog or on the Locator page;
an empty value removes the condition and
whitespace-only text is invalid. The Case card shows the condition. Changing
the selector preserves it; selecting another locator type replaces the locator. Click, Type, and Select option also support all four
locator types, as do Assert text, Assert HTML, and Assert value. Each dialog
still owns its action-specific fields and independent validation: none for
Click, Text for Type, Value for Fill, a Value-or-Label choice for Select option,
Expected text for Assert text, Expected HTML for Assert HTML, and Expected value
for Assert value.

The owner reported that tests passed after the Fill and Click layout updates.
The browser scenario covers locator choices, the variable switch, inner-text
validation and editing, card summaries, dialog creation, and ZIP export.
Manual recovery and bilingual visual checks remain outstanding.

This is a practical rule for component design: share a thing only when it has
the same meaning, behaviour, and future direction everywhere it appears.

## Data and recovery

Fill steps retain their nested locator and Value in the same plain recovery
snapshot as the other authored steps. Focused tests protect both the detached
draft copy and the IndexedDB autosave record. That matters because a recovery
save must not keep Vue’s live reactive objects.

The later Fill-model refactor introduces an authored `FillStep` type in the
shared plan-schema package. The Fill dialog emits an authored object on Save;
the card and page receive an editor draft object, and the page sends a
replacement draft to its parent for Apply. An editor draft can contain
incomplete or unrecognised recovered data, so it must not be treated as a
validated portable Step merely because its action is `fill`. The runner's
execution type represents a later, resolved value. [Lesson 48](48-fill-step-model-boundaries.md)
examines these boundaries in more detail.

## Try it

Add a Fill step for a textbox named `Email` with Value
`author@example.com`. Blur the empty Role and Value fields one at a time and
compare their messages. Save, select a Plan variable on the Fill page, and
apply it. Switch back to a literal and confirm the Value field returns before
applying. Inspect the Case card's locale-aware preview, then clone the card,
refresh, and restore the recovery copy. Finally, open Click and Type to confirm
their shared locator fields still focus and validate correctly. Add a CSS or
XPath Fill target with inner text, open the Locator page, change its selector
and condition, and check that invalid whitespace blocks Apply and the Case
card shows the saved value. Check the accordion order and separate Apply actions.

## You are ready when

- You can explain the authoring difference between Type and Fill.
- You can identify the common locator fields and the action-specific fields on
  each dedicated Step page.
- You can distinguish a literal Fill value from a Plan-variable reference and
  explain when Apply changes the draft.

[← Previous: Type-step authoring](10-type-step-authoring.md) · [Course outline](../README.md) · [Next: Select-option authoring →](12-select-option-authoring.md)
