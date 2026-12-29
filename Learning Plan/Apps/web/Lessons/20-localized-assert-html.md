# Lesson 20: Localized Assert-HTML expectations

[← Previous: Localized Assert-text expectations](19-localized-assert-text.md) · [Course outline](../README.md) · [Next: Localized Assert-value expectations →](21-localized-assert-value.md)

Assert HTML uses the same early M11 locale-override model as Assert text while
keeping HTML practical to author. Its required `expected.default` and alternate
HTML values under `expected.locales` are strings that can contain variable tokens.

## Shared locale behaviour

Plan Locale and each override draw from the same maintained JSON catalogue of
66 canonical locale tags. Interface language remains independent: changing the
editor language never changes the configured execution locale or an expected
HTML value.

## Multiline HTML values

The Assert HTML Step page's Locales section is separate from its expected-value section.
The list supports Add, Edit, and confirmed removal. Literal base and override
values use multiline fields, because HTML commonly contains markup across
several lines. Required Locale and Expected HTML feedback appears after blur or
Save. Applying a tokenized default preserves the alternate assertion locales.
The selected assertion string's tokens resolve using effective variable locales.

## Configured-value preview

Each card emphasizes the exact value selected by the Plan Locale. When a
matching override exists, that HTML value is primary-coloured; otherwise the
default is emphasized. Variable replacements are marked as code and identify
their variable and matching locale on hover.

## Try it

Set Plan Locale to `fr-CA`. Add an Assert HTML step whose default is
`<strong>Welcome</strong>`, then add an `fr-CA` override of
`<strong>Bienvenue</strong>`. Confirm the French value is emphasized. Switch the
Plan Locale to `en-CA`, confirm the default is
emphasized without shifting the page, then refresh and restore the local draft.

## You are ready when

- You can explain why Assert HTML uses multiline base and override inputs.
- You can distinguish the Plan Locale preview from the editor's interface
  language.
- You know that the editor preserves literal HTML values; it does not parse or
  sanitize them while authoring.

[← Previous: Localized Assert-text expectations](19-localized-assert-text.md) · [Course outline](../README.md) · [Next: Localized Assert-value expectations →](21-localized-assert-value.md)
