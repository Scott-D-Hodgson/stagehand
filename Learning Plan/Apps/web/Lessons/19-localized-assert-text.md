# Lesson 19: Localized Assert-text expectations

[← Previous: Selected-step validation](18-selected-step-validation.md) · [Course outline](../README.md) · [Next: Localized Assert-HTML expectations →](20-localized-assert-html.md)

An Assert text step has a required literal or variable `expected.default`.
Literal defaults can have `expected.locales` overrides. Applying a variable
removes those overrides and delegates localization to the variable.
If an author switches to a variable and back before applying, the local form
retains the previously entered literal overrides for continued editing.

## A maintained locale catalogue

Plan Locale and each Assert-text override use the same reviewed JSON catalogue
of 66 canonical locale tags. This is the editor's maintained supported set, not
an exhaustive list of every BCP 47 tag. The interface language remains a
separate local preference. Changing the editor from English to French never
changes a plan's execution locale or its expected values.

## Step-page override authoring

The Assert-text Step page's Locales section lists literal overrides.
Add and Edit open a small Bootstrap dialog for one Locale and Expected text
value. The dialog validates required fields on blur and Save; removal uses a
confirmation dialog. Base-step editing and cloning preserve overrides, and the
ordinary draft/recovery path deep-copies their locale map.

## Configured-value preview

The Case card previews the value selected by the configured Plan Locale. It
shows the active value and, when applicable, a locale pill and variable name.

## Try it

Set Plan Locale to `fr-CA`. Add an Assert text step with default `Welcome` and
an `fr-CA` override of `Bienvenue`. Confirm the override is emphasized. Switch
Plan Locale to `en-CA` and confirm the default is emphasized. Refresh after a
local save, restore the draft, and confirm the override remains.

## You are ready when

- You can distinguish interface language, Plan Locale, and expected-value
  locale overrides.
- You know why the editor keeps a maintained locale set instead of claiming to
  enumerate all possible BCP 47 tags.
- You can explain the Step page's configured-value colour preview.

[← Previous: Selected-step validation](18-selected-step-validation.md) · [Course outline](../README.md) · [Next: Localized Assert-HTML expectations →](20-localized-assert-html.md)
