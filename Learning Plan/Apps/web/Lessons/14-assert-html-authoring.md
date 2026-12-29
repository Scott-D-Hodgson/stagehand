# Lesson 14: Assert-HTML authoring

> “Markup is part of the contract when the structure matters.” — Laila Morgan, Test Engineer

[← Previous: Assert-text authoring](13-assert-text-authoring.md) · [Course outline](../README.md) · [Next: Assert-value authoring →](15-assert-value-authoring.md)

An Assert HTML step compares a target’s inner HTML with an expected value. The
current editor authors this shared-contract shape:

```json
{
  "action": "assertHtml",
  "name": "Check welcome markup",
  "description": "Check the welcome HTML",
  "locator": {
    "role": "heading",
    "name": "Welcome"
  },
  "expected": {
    "default": "<strong>Welcome</strong>"
  }
}
```

## HTML is still an expected value

Assert HTML shares the same `expected.default` object shape as Assert text.
What differs is the runner’s comparison content: the assertion checks inner
HTML rather than visible text. The dialog therefore uses a multiline Expected
HTML field, which makes markup easier to enter and review without changing the
stored contract.

The schema package exports an authored `AssertHtmlStep` type. The editor uses
separate draft and form types so incomplete recovered data can be repaired;
successful dialog saves emit an authored Step and the page applies a replacement
draft through its parent. Runtime validation still checks imported documents.

On the Step page, the default and locale overrides are strings that can contain
variable tokens. The Case card previews the locale-aware value and identifies
each replacement on hover. Applying a tokenized default preserves the
assertion's locale overrides.

The selected locator and Expected HTML are required and independently
blur-gated; Accessible name remains optional for Role. The early M11 workflow adds optional localized expected
values; [Lesson 20](20-localized-assert-html.md) covers that dedicated Step-page flow.

## Shared target and recovery

Assert HTML supports Role/Accessible-name, CSS, XPath, and Label targets, like
Assert text and the interaction Steps. The Step page keeps target edits local
until Apply, and the Case card summarizes the selected locator. CSS and XPath
targets can include optional inner text in the dialog or Step page. This
condition identifies the target; it is distinct from the expected HTML. An empty
condition removes it, whitespace-only text is invalid, and the Case card shows
it. Changing the selector preserves the condition. Its HTML-specific expected
field remains owned by the dedicated Step page. The nested locator and
`expected.default` are copied into the plain
recovery snapshot. Focused checks protect detached expected-HTML copying and
IndexedDB autosave.

The owner reported all requested tests passed. Browser coverage exercises
locator changes, inner-text validation, Step-page editing, creation, ZIP export, and
a variable-backed expectation. The owner reported all tests passed for this
slice. Manual recovery and bilingual visual checks remain outstanding.

## Try it

Add an Assert HTML step for a heading named `Welcome`, with Expected HTML
`<strong>Welcome</strong>`. Blur an empty Role and Expected HTML field
independently to compare their feedback. Save, add a literal locale override,
then enter and apply a Plan-variable token on the Step page. Confirm the override
remains, inspect the Case card, and edit and clone the step. Refresh and
restore the recovery record.
Try each target locator and confirm the HTML expectation remains unchanged
when only the target is edited. Add a CSS or XPath target with inner text and
verify it stays separate from the expected HTML, validates on blur, and appears
on the Case card after Apply.

## You are ready when

- You can distinguish Assert HTML’s inner-HTML comparison from Assert text’s
  visible-text comparison.
- You know why both forms save `expected.default` despite using different
  input controls.
- You can distinguish a literal HTML default from a Plan-variable reference
  and explain which source controls localized expectations.
- You know that localized Assert-HTML expectations are covered by the early M11
  workflow in [Lesson 20](20-localized-assert-html.md).

[← Previous: Assert-text authoring](13-assert-text-authoring.md) · [Course outline](../README.md) · [Next: Assert-value authoring →](15-assert-value-authoring.md)
