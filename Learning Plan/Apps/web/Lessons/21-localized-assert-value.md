# Lesson 21: Localized Assert-value expectations

[← Previous: Localized Assert-HTML expectations](20-localized-assert-html.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)

Assert value completes the editor's first localized assertion trio. Its required
`expected.default` and optional `expected.locales` entries are strings that can
contain variable tokens. Applying the default preserves the alternate entries.

## The shared override pattern

The Step-page Locales section uses the same maintained JSON catalogue,
Add/Edit dialog, confirmed removal, and recovery behaviour
as Assert text and Assert HTML. It is separate from the base-step dialog, so
the normal assertion form remains focused on its Role, Accessible name, and
default Expected value.

## Configured-value preview

The card emphasizes the exact expected value selected by the Plan Locale. A
matching override is primary-coloured; otherwise the default is emphasized.
Variable replacements are marked as code and identify the variable and its
matching locale on hover.

## The associated-label check

The optional always-soft `associatedLabel` check has its own Step-page section,
default value, and locale overrides. Its strings can contain variable tokens.
The two expectations use separate local form state; selecting an assertion
locale precedes resolving the selected string's variables.

## Try it

Set Plan Locale to `fr-CA`. Add an Assert value step for a textbox named
`Email` with default `author@example.com`, then add an `fr-CA` override of
`auteur@example.com`. Confirm that the French value is
emphasized. Edit and clone the step, then refresh and restore the recovery copy
to confirm the override remains.

## You are ready when

- You can explain why all three current assertion types use the same localized
  expected-value pattern.
- You can identify the effective value selected by Plan Locale.
- You can distinguish the associated-label form from the expected-value form
  and explain how variable tokens and locale overrides interact.

[← Previous: Localized Assert-HTML expectations](20-localized-assert-html.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)
