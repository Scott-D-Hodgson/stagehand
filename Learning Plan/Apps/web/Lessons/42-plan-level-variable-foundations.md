# Lesson 42: Plan-level variable foundations

> “How can a plan reuse a typed value without putting a secret in the browser?” — Val “Value Keeper” Kumar, Developer

[Previous: Web editor source organization](41-web-editor-source-organization.md) · [Course outline](../README.md) · [Next: Feature visibility](43-feature-visibility.md)

## Goal

Understand the first M12.1 variable-authoring slice: what the Plan route can
store now and which variable capabilities remain deliberately deferred.

## A definition is not a reference

A variable definition gives a name to a reusable value. The initial Plan route
can create Text, Number, Boolean, and environment-variable-name defaults. It
stores ordinary defaults as their real scalar type, so `3` remains a number and
`true` remains a Boolean rather than becoming text.

An environment-variable definition stores only a name such as `STAGEHAND_USER`.
It does not ask for, retain, or recover the value supplied by that environment
variable. This keeps the browser editor on the safe side of the protected-value
boundary.

A variable reference is a token such as `{{userName}}` within a plain string.
Supported Step values, assertion values, locators, and locator waits can use
tokens alongside ordinary text. Inline completion helps insert known names.
The editor resolves previews using the active locale and redacts environment-backed
values; execution resolves the saved tokens using the applicable variable scope.

Navigate stores a `protocol` of `https://` or `http://` separately from its
`url` address. The selector defaults to HTTPS. Enter an address such as
`example.test/sign-in`, including supported non-environment variable tokens.
Environment-backed variables are not permitted in URLs or locators. Entering an HTTP or HTTPS prefix selects that protocol and removes the
prefix from the address field. Bundle validation checks known variable definitions, and preparation
checks the resolved type and address before execution. The runner joins the
protocol and resolved address; environment values are supplied to preparation,
not stored by the editor. An address still needs a valid host.

## Preserve drafts without sharing them

The draft service copies variable definitions when it creates a recovery or
other plain-data snapshot. This prevents a later form edit from mutating the
previous snapshot by reference. The same rule applies to the plan's
shared-step data.

The draft model also represents a Date definition separately from a scalar
default. Its copy and save paths preserve the base, offset, format, and an
independent locale-format map. Focused tests cover reactive recovery and ZIP
round trips, including Case, data-set, and Step variable scopes. The editor can
create and edit Date variables, preview their values, manage locale formats,
and import valid bundles containing them.
The owner reported that Date import and export worked as expected. Automated
browser coverage uses modal doubles, so inspect the real dialogs separately in
both interface languages.
The Date page uses a Today or fixed base, signed day offset, and a common or
custom format. Locale overrides choose their own format. The card preview uses
the editor machine's local date; a CLI run uses the runner machine's local date
at the start of the run, so a Today preview can differ from execution.

## Current boundary

The Variable page can add, edit, and remove localized literal values for Text,
Number, and Boolean variables. Its card previews the matching Plan locale,
falling back to the default otherwise. The default form applies changes only
after Apply, and leaving with unapplied edits requests confirmation. The
Environment form continues to accept only an environment-variable name.

Each new Plan variable also needs a non-blank description. The Variable page
shows its description and default fields above independently expandable
**Locales**, **Matching steps**, and **Matching cases** sections where applicable. Apply saves the description
and default together after validation; an invalid field disables Apply and a
dirty form prompts before navigation. Locale overrides save independently of
the default form. Matching steps links to known Case Step references. Matching
cases links to distinct Cases that use the Plan variable directly or through
shared Steps under the current Plan locale and default data set. Step, data-set,
and Case definitions can shadow the Plan variable; another selected data set
can change the matches. The list analyses the current draft rather than
predicting whether execution reaches a Step. Missing Cases or shared groups
cannot contribute their unavailable Steps. Existing definitions without a description remain
valid in the shared contract, but their default form needs a description before
changes can be applied.

The editor does not yet author data sets or Case- or Step-level
definitions. Imported Cases and shared Steps may
already contain references. An unambiguous Plan-variable rename updates
matching references, and removal is blocked with their document paths while
matches remain. The check is conservative: a same-named reference may be
reported even when a narrower definition shadows the Plan variable. A rename
is also blocked if narrower definitions make its effect ambiguous. Plan Variable
cards show the type icon, description, locale-aware value, and separate lists
of matching Cases, Case Steps, and shared-step groups when present. Open a card
to edit the value and description on the Variable page; Remove remains on the
card, and the creation dialogs are still available. Case and shared-group lists
use the active locale and narrower scopes. The Case Step list is conservative,
can include shadowed names or inactive locales, and excludes shared-group Steps.
The Variable page separately links to matching Case Steps.

## Try it

1. Create one Text and one Number variable in the Plan route.
2. Create an environment-variable variable and confirm that the form asks only
   for the environment variable's name.
3. Refresh after the draft autosaves, restore it, and verify the definitions
   remain present.
4. Add a locale value, change the Plan locale, and inspect the Variable card's
   value, type icon, and any matching Case, Step, and shared-group lists.
5. Edit the default without applying it and try to leave the Variable page.
6. Insert a variable token on a Type Step, apply it, and follow the matching Step
   link from the Variable page.
7. With a synthetic imported bundle that references a Plan variable, try its
   removal and inspect the paths shown before renaming it.
8. Add a Navigate step, choose HTTP and then HTTPS, and use a Text variable
   whose value is `example.test`. Apply, revisit the Step card, and check recovery and ZIP export.
9. Add an Assert Text locale override, then add a variable token to the default.
   Confirm the override remains and the Case card uses the selected locale.
10. Repeat with Assert HTML, then edit and clone the step to inspect reference
    preservation.
11. Repeat with Assert Value and confirm its associated-label settings remain
    intact when the step is edited or cloned.
12. Add an associated-label locale override and a token in its default. Confirm
    the override remains and tokens resolve in the selected value.
13. Create a Date variable, try a fixed date and a negative offset, and choose
    a format. Apply the change, add a locale format, and inspect the card
    preview. Try leaving the default form with unapplied changes.
14. Add a description, apply it, and reopen the variable. With a Case that
    references it, expand both matching sections and follow a Matching cases
    card to its Case. Check a shared-Step use and a shadowing definition too.
15. Add a Date locale format while the default form is dirty and check that its
    pending fields remain intact.

## You are ready when

- You can distinguish an ordinary variable default, an environment-variable
  name, and a Type Step variable reference.
- You can explain why preserving the scalar type matters.
- You can explain how Navigate combines a protocol and address, and why its
  variable choices differ from Type and Fill.
- You can explain how Date authoring, recovery, and ZIP round trips preserve definitions and references.
- You can identify the remaining M12.1 work without treating it as shipped.

[Previous: Web editor source organization](41-web-editor-source-organization.md) · [Course outline](../README.md) · [Next: Feature visibility](43-feature-visibility.md)
