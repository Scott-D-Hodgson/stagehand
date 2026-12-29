# M12 — Variables, data sets, and shared steps

**Status:** In progress; estimate proposed
**Estimate:** 6–10 focused human person-days  
**Depends on:** [M11](M11-configuration-and-localized-assertions.md)

## Objective

Make the agreed data and reuse contracts authorable through controlled forms.

## Tasks

- [ ] Create and edit supported variable definitions, localized values, named data sets, and the default data-set selection.
- [ ] Record environment-variable names without requesting or storing actual secret values.
- [ ] Create shared step groups and references using the supported one-level reuse contract.
- [ ] Explain missing variables, invalid data sets, shared-step references, and unsupported nesting through shared validation.
- [ ] Protect dependent references during rename/removal and include the resulting edits in recovery and conflict comparison.
- [ ] Verify representative documents through shared validation and import/export in both interface languages.

## Deliverables and completion evidence

Author a synthetic data-driven plan with an environment-variable reference and shared steps, round-trip it, and demonstrate actionable invalid-reference feedback without entering secrets.

Deliver the relevant forms, synthetic examples, documentation, and verification records. Add focused automated checks for data preservation and contract integration, plus browser checks for the affected user flows. Follow the localization and presentation baseline in [ADR-006](../Backlog/decisions/ADR-006-editor-technology-and-ui-baselines.md) and recovery baseline in [ADR-005](../Backlog/decisions/ADR-005-editor-draft-recovery.md).

## Incremental delivery

The Plan-page Case cards now use a dedicated component with the Case name,
description, Step names and nested shared-group Steps. Footer actions reorder
or remove references, and the Case page applies reference-path edits with its
other defaults. The owner reports that the requested dev-container tests passed;
broader manual and accessibility review remain outstanding.

The current Variable card update adds a dedicated component with a type icon,
description, locale-aware value, and separate matching Case, Step, and
shared-group lists. The card opens the Variable page for editing; its Remove
action remains available and creation dialogs are retained. Case and shared-group
matches use the active locale and narrower scopes, while Case Step matches remain
conservative. A browser download URL now remains available briefly while the
browser starts an export, and the clock-wait recovery test waits for the actual
saved record. The owner reported that the focused Type Step browser test passed;
complete dev-container verification and manual review of this slice are pending.

Step cards no longer offer a partial Edit action. Authors open a card to edit
the Step on its page; creation dialogs remain available for adding Steps.
Dev-container verification of this change is pending.

Variable interpolation is the current priority ahead of data-set authoring.
Supported Step values, assertion values, locators, and locator waits use
`{{name}}` tokens in plain strings, with doubled delimiters for literal
braces. The schema rejects the former whole-field reference objects. Step
preparation resolves tokens using the existing scope and locale rules; URL and
locator interpolation reject environment-backed values. The editor supports
inline completion, reference tracking, and safe previews. Step cards display
resolved replacements with the variable name and any matching locale in the
hover text; environment-backed values are redacted. The owner reports that
the requested development-container tests passed. This does not establish every
manual, screen-size, language, or assistive-technology combination.

Step cards now separate descriptions, Before waits, locator details, values,
and After waits into card bodies when those details exist. Their decorative
staggered watermark adjusts to the card size. The owner reports that the
development-container tests passed for the card presentation changes.

The current editor slice adds Case-page Bulk Selection. It can delete any
selected Steps after confirmation or convert a consecutive range into a shared
group and replace it with a Case reference in one bundle update. Conversion
explains nonconsecutive selections, nested shared references, and Step-level
variable definitions rather than discarding data. Shared-reference cards list
the group's Step names or show an empty message. Focused tests have been added;
the owner's development-container results for this slice are pending.

The current editor walkthrough covered the Plan, Case, Step, Wait, Variable,
and shared-step workflows, including recovery and ZIP round trips. The owner
reports that the development-container tests passed and the walkthrough checks
worked as expected. This does not establish every screen-size, assistive-
technology, or multi-tab combination required for milestone completion.

Variable pages require descriptions for default edits and offer independent
Locales, Matching Steps, and Matching Cases sections. Matching Cases uses the
current Plan locale and default data set, considers narrower variable scopes,
and includes uses through shared Steps. Execution with a different data set can
produce different matches, and the draft-based list does not guarantee a Step
will execute. Shared-step group pages also list distinct Plan Cases that
directly reference the group. The owner reports that all requested tests passed
for the Shared Steps Matching Cases slice; a manual visual review of that slice
has not been reported. The shared schemas accept optional non-blank variable
descriptions, so older definitions remain valid.

The current M12.1 work provides plan-variable defaults, dedicated Variable
pages, and localized literal values for Text, Number, and Boolean variables.
Existing matching references in Cases and shared Steps are updated on an
unambiguous Plan-variable rename; removal is blocked while matches remain.
Narrower definitions conservatively block an ambiguous rename. The web tests,
type-check, and build passed in the development container for this protection
slice. Step cloning requires confirmation and copies complete Step data.
The current token cutover replaces the former whole-field variable chooser:
supported fields can contain multiple tokens, including in assertion locale
overrides. Preparation chooses an assertion's matching locale first and then
resolves its tokens using each selected variable definition's locale. Navigate
stores its protocol separately and rejects environment-backed, Boolean, and
Number variables in its address. Existing plans using reference objects must
be updated. Every Step now also requires a non-blank name and description;
older saved Steps without them need updates before validation or execution.
Milestone-wide browser, recovery, conflict, and round-trip evidence remains open.

The editor now offers browser-local visibility preferences for locales,
variables, browser settings, overrides, and accessibility. Hiding controls
does not remove the plan's saved settings or change its effective locale.
Warnings identify hidden features in use and allow them to be enabled. The
development-container web suite passed 103 tests and the production build;
two browser checks passed using a modal test double. The owner has reviewed
the updated warning presentation; broader desktop/mobile and bilingual manual
coverage remains to be completed. Shared-step authoring is the agreed editor
feature remains available ahead of data-set authoring.

The first shared-step slice adds a local visibility switch, Plan-page cards,
creation of uniquely named empty groups, and a group page showing its step
count and existing action names. Saved groups are retained when hidden, and
valid group routes can be recovered. The development-container web suite
passed 106 unit tests and the production build; three browser checks passed
using a modal test double, including synthetic ZIP export. The following slice
reuses the Step cards and pages to author and reorder group steps and their
waits. The development-container web suite passed 107 unit tests and the
production build; three browser tests passed using Bootstrap test doubles. One
browser flow covers a Navigate step, its Before wait, card actions, and ZIP
export. Case steps can now reference an existing shared group, preview its
steps read-only, and report a missing group. Case and Shared Steps cards use
decorative action-icon patterns, with an empty-set pattern for empty lists. The
development-container web suite passed 108 unit tests, five browser tests, and
the production build; focused browser checks and a build also passed after the
preview and watermark adjustments. Browser checks use Bootstrap test doubles.
Group renames now update Case references together, and removal is blocked
while references remain. The editor checks dependencies before confirmation
and again when removal is confirmed. For an invalid recovered draft containing
a nested shared-group call, the same dependency check preserves that reference;
nested authoring remains unsupported. The development-container web suite
passed 110 unit tests, six browser tests, and the production build. The browser
checks use Bootstrap test doubles and cover renaming references in two Cases,
blocked and confirmed removal, recovery, and ZIP export. A full manual and
two-tab conflict verification walkthrough remains outstanding.

The shared-step page requires a description and presents its Steps in an
accordion. Creation also requires a description.
The Plan page counts groups with missing descriptions and highlights their
cards. The shared runtime validator requires a non-blank entry for each group
ID in `sharedStepsDescriptions`; older ZIP plans without those entries must be
updated before import, while recovered local drafts can be repaired in the
editor. Rename and removal keep descriptions aligned with their groups. The
owner reports the tests passed; manual real-dialog and bilingual review remain
outstanding.

The current shared-group card update adds a dedicated Plan-card component with
the group description, Step names, a size-responsive mixed-action watermark,
and a Remove action. The card opens the group page; its name and description
now share one validated Apply action, including reference updates on rename.
The owner reported passing tests for the preceding Case-reference card changes;
dev-container checks for the Plan card and combined form, and manual review,
remain pending.

1. **Variables and protected references:** author plan-level variable
   definitions, their default localized literal values, and default
   environment-variable references. Support tokens in the agreed Step fields.
   Case- and Step-level variable-definition authoring follows
   in a later M12 slice.
2. **Shared steps and dependency feedback:** author one-level shared groups and
   references, then present their validation and dependency feedback.
3. **Data sets:** author named data sets and the default selection.
4. **Integration evidence:** verify the completed M12 surface through recovery,
   portable ZIP export/import, and both interface languages.

## Decisions made

- Renaming a referenced variable updates each supported reference
  automatically.
- Removing a referenced variable is blocked until the author resolves its
  references; the editor identifies the affected references in the removal
  flow.
- The first protected-value UI authors an environment-variable name for a
  variable's default value only. Localized protected values are deferred until
  a concrete authoring need is identified.
- Assertion defaults and locale overrides can contain variable tokens. The
  matching assertion locale is selected before its tokens are resolved; each
  selected variable applies its own matching locale or default.
- Renaming a shared group updates its matching Case references in one editor
  draft update. Removing a referenced group is blocked and identifies the
  references; removing an unreferenced group requires confirmation.

## Open decisions and exclusions

Decide the data-set presentation before its implementation. Loops, nested
reuse, execution previews, and secret-value storage are outside scope.

Estimates use the assumptions in the [Phase 2 overview](Phase-2-visual-authoring.md); re-estimate before starting. Tasks remain unverified until completion evidence is recorded.
