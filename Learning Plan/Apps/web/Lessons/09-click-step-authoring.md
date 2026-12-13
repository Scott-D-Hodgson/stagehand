# Lesson 9: Click-step authoring and modal lifecycle

> “A form should explain the choice it offers, not recite every choice it does not.” — Mira “Modal” Chen, Interface Developer

[← Previous: case-reference authoring](08-case-reference-authoring.md) · [Course outline](../README.md) · [Next: Type-step authoring →](10-type-step-authoring.md)

The editor’s current Click form creates the shared-contract shape for a Click
step:

```json
{
  "action": "click",
  "locator": {
    "role": "button",
    "name": "Continue"
  }
}
```

Click can target a Role with an optional Accessible name, a CSS selector, an
XPath selector, or a Label. The selected target is required; validation shows
the relevant localized message rather than errors for every other locator
alternative. The Step page keeps edits local until Apply, and the Case card
summarizes the selected target. CSS and XPath targets can include an optional
inner-text condition in the dialog or on the Step page; an empty value removes
it and whitespace-only text is invalid. The card shows the condition. Editing
the selector preserves it, and changing locator type replaces the locator.

The owner reported all requested tests passed. Browser coverage exercises
locator changes, card editing, creation, ZIP export, and preservation of the
existing Step settings. Manual recovery and bilingual visual checks remain
outstanding.

## Agreed editor follow-up

The planned Click interface will offer Role, Label, CSS, and XPath as visible
choices in its creation dialog and remember the last choice locally. Role is the
initial default. The Step page will show the selected locator's fields and
offer a deliberate Change locator type action. Changing type will replace the
previous locator only when the local form is applied, with the existing dirty-
form navigation gate. These behaviours are agreed future work; the current
controls still operate as described above. The existing Click model and shared
locator types remain in plan-schema; no separate Click model per locator is
planned.

## Data and recovery

Click steps include a nested `locator` object. Vue makes editor state reactive,
but IndexedDB needs ordinary cloneable data. The editor copies nested step data
into a plain snapshot before autosave. This keeps recovery and multi-tab
comparison working while the user edits a nested locator.

The model refactor adds an authored `ClickStep` type to plan-schema and
`ClickStepDraft` and `ClickStepForm` types to the editor. The dialog emits an
authored Click object after validation; the card and page receive a draft, and
the page sends a replacement draft to its parent for Apply. A recovered draft
can be incomplete and is not necessarily a valid portable Step. [Lesson 48](48-fill-step-model-boundaries.md)
compares these boundaries across Click, Fill, and Type.

The step chooser leads to a Navigate, Click, or Type dialog. Existing steps can be
edited, cloned after confirmation, or removed after confirmation. These are small
forms today, but their values remain part of the same recoverable case-document
draft as every other M9 change.

## Bootstrap modal lifecycle

Bootstrap owns the visual modal lifecycle while Vue owns the state. The dialog
waits for Bootstrap’s `shown.bs.modal` event before focusing the first useful
control. It waits for `hidden.bs.modal` before Vue removes the component. That
order matters: removing a modal too early can leave Bootstrap’s backdrop or
page-scroll lock behind.

The dialogs use a static backdrop. Clicking outside does not dismiss one,
avoiding accidental loss or close-induced field validation. Authors can still
use the visible × and Cancel controls, and Bootstrap’s normal Escape handling.

## Try it

Add a Click step with Role `button` and Accessible name `Continue`. Confirm
cloning it, edit the clone to change the name, and remove the original after
confirmation. Then open a new
Click dialog, choose each locator type, leave its target empty, blur it, and
observe the relevant message. Add a CSS Click target with inner text, edit its
selector and condition on the Step page, and check Apply and the Case card.
Finally, cancel it with the × and with Cancel, then click the backdrop and
confirm that the dialog remains open.

## You are ready when

- You can identify the supported locator types and explain why validation
  reports the selected type's error.
- You know why nested reactive data needs a plain copy at the IndexedDB edge.
- You can describe why a modal’s `shown` and `hidden` events matter to focus
  and page scrolling.

[← Previous: case-reference authoring](08-case-reference-authoring.md) · [Course outline](../README.md) · [Next: Type-step authoring →](10-type-step-authoring.md)
