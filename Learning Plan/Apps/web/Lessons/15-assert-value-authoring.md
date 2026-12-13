# Lesson 15: Assert-value authoring

> “Check the value the person depends on, not merely what happens to be visible.” — Darius Bell, Test Engineer

[← Previous: Assert-HTML authoring](14-assert-html-authoring.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)

An Assert value step compares a control’s value with an expected value. The
current editor authors this shared-contract shape:

```json
{
  "action": "assertValue",
  "locator": {
    "role": "textbox",
    "name": "Email"
  },
  "expected": {
    "default": "author@example.com"
  }
}
```

## A literal or variable default value

The dialog requires a target and Expected value, while Accessible name remains
optional for a Role target. Each field’s feedback is independently blur-gated. The creation
dialog saves a literal `expected.default`; the Step page can replace it with a
Plan-variable reference. Apply saves the reference, and the Case card previews
its locale-aware value and identifies the variable. Applying the variable
removes literal assertion locale overrides. [Lesson 21](21-localized-assert-value.md)
covers the Step-page locale flow.

## The associated-label boundary

The editor also authors the optional always-soft associated-label check on its
own Step-page tab, with a separate default. A literal default can have literal
locale overrides; a Plan-variable default uses the variable's locales and
removes the former literal label overrides on Apply.

## Shared target and recovery

Assert value supports Role/Accessible-name, CSS, XPath, and Label targets, like
the other applicable Steps. The Step page keeps target edits local until Apply,
and the Case card summarizes the selected locator. A Label locator identifies
the target; the optional associated-label assertion remains a separate check.
CSS and XPath targets can include optional inner text in the dialog or Step
page. This condition identifies the target independently of the expected value
and associated-label check. An empty condition removes it; whitespace-only text
is invalid. Changing the selector preserves it, and the Case card shows it.
Its Expected value field belongs in the assertion dialog. The nested locator and expected value
are copied into the plain recovery snapshot; focused checks cover detached
copying and IndexedDB autosave.

The owner reported all requested tests passed. Browser coverage exercises
locator changes, inner-text validation, card editing, creation, ZIP export, and
preservation of variable-backed expected value and associated-label checks. The
owner reported all tests passed for this slice. Manual recovery and bilingual
visual checks remain outstanding.

## Try it

Add an Assert value step for a textbox named `Email`, with Expected value
`author@example.com`. Blur the empty Role and Expected value fields separately,
then save and add a literal locale override. Select and apply a Plan variable,
then check that the override is removed and inspect the Case card. Configure the associated-label
check, edit and clone the step, then refresh and restore the recovery copy.
Try each target locator and confirm the associated-label check is unaffected
when only the target changes. Add a CSS or XPath target with inner text and
verify it stays separate from both assertions, validates on blur, and appears
on the Case card after Apply.

## You are ready when

- You can distinguish a control’s expected value from its Accessible name.
- You know why this form saves `expected.default` and can add optional locale
  overrides outside the base dialog.
- You can distinguish the optional associated-label check from the expected
  value and explain how switching its default to a variable affects locales.

[← Previous: Assert-HTML authoring](14-assert-html-authoring.md) · [Course outline](../README.md) · [Next: Localized Assert-value expectations →](21-localized-assert-value.md)
