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

Variable interpolation is the next priority ahead of data-set authoring. The
agreed `{{name}}` plain-string syntax uses doubled delimiters for literal
tokens and resolves once. A shared parser is the first slice; existing editor,
validation, and execution behaviour remains in place until integration. The
owner reports that the plan-schema tests passed for the parser slice.
The standalone resolver adds existing scope and locale rules,
Date handling, explicit protected-value policy, and separate resolved parts for
future context-specific handling. The owner reports that tests passed for this
slice; it is not yet connected to validation, the editor, or the runner.
A subsequent standalone locator helper handles quoted CSS and XPath tokens,
Role accessible names, Labels, and inner text, rejecting protected values. The
owner reports that the requested plan-schema and CLI Chromium tests passed. Later
slices must integrate this helper. A standalone Navigate URL helper now encodes
tokens by component, validates whole-hostname tokens, and rejects protected
values. The owner reports that its plan-schema and CLI Chromium tests passed in
the development container. Later slices
must integrate URL safety and protected-value restrictions, preserve locale and
scope rules, update editor reference tracking, and provide a migration from whole-field
references and existing token-like literals. Token names cannot contain braces;
the owner confirmed their existing variable names do not contain them.
The transition must remove `textOrVariableReference` and the corresponding
authored TypeScript unions when the affected Step and assertion fields become
plain strings. Update the editor, runner, schema validation, reference
tracking, and fixtures together so neither the old object form nor unresolved
tokens are mistaken for functioning authoring or execution.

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
slice. Navigate, Type, Fill, and Select option Steps now author Plan-variable
references, and Variable pages list matching Case Steps. Navigate accepts Text
and environment variables and stores its HTTP or HTTPS protocol separately
from the address; Boolean and Number variables cannot be used there. Step cloning now requires
confirmation and copies complete Step data. The current web suite passed 88
tests, type-check, and build; schema, runner-core, and plan-engine checks also
passed for the Navigate contract update, and the owner reported that all tests
look good. Other supported
Step fields and milestone-wide browser, recovery, conflict, and round-trip
evidence remain open. The Assert Text default expectation now supports a
Plan-variable reference with a locale-aware Case-card preview; assertion
locale overrides remain literal in the editor. The development-container web
suite passed 88 tests, type-check, and build for this slice; the owner accepted
the card presentation. The Assert HTML default now uses the same variable
chooser and locale-aware card preview, preserving the reference when edited or
cloned. The web suite passed 88 tests, type-check, and build for this slice;
the owner accepted the result. Assert Value's default expectation now follows
the same pattern while retaining associated-label settings; its web suite
passed 88 tests, type-check, and build, and the owner accepted the result.
The optional associated-label default can also reference a Plan variable.
Applying that choice removes the label's literal locale overrides, allowing
the variable's locales to supply the expectation. The web suite passed 91
tests, type-check, and build for this slice, and the owner accepted the result.
Applying a variable to any assertion default removes that assertion's literal
locale overrides, and preparation uses the variable's locales even if an
imported document still contains overrides. Individual locale-override
variable controls are not planned for this workflow. The development-container
checks passed 99 web, 78 schema, 183 runner-core, and two Phase 1 integration
tests, plus the web type-check and production build. The owner accepted the
result.

The editor now offers browser-local visibility preferences for locales,
variables, browser settings, overrides, and accessibility. Hiding controls
does not remove the plan's saved settings or change its effective locale.
Warnings identify hidden features in use and allow them to be enabled. The
development-container web suite passed 103 tests and the production build;
two browser checks passed using a modal test double. The owner has reviewed
the updated warning presentation; broader desktop/mobile and bilingual manual
coverage remains to be completed. Shared-step authoring is the agreed editor
priority ahead of data-set authoring.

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

The shared-step page now requires a description, applies edits separately,
and presents its Steps in an accordion. Creation also requires a description.
The Plan page counts groups with missing descriptions and highlights their
cards. The shared runtime validator requires a non-blank entry for each group
ID in `sharedStepsDescriptions`; older ZIP plans without those entries must be
updated before import, while recovered local drafts can be repaired in the
editor. Rename and removal keep descriptions aligned with their groups. The
owner reports the tests passed; manual real-dialog and bilingual review remain
outstanding.

1. **Variables and protected references:** author plan-level variable
   definitions, their default localized literal values, and default
   environment-variable references. Make supported Step fields able to select
   those variables. Case- and Step-level variable-definition authoring follows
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
- An assertion default backed by a variable delegates localization to that
  variable. Applying it removes literal overrides; the editor does not offer
  variable references for individual assertion locale overrides.
- Renaming a shared group updates its matching Case references in one editor
  draft update. Removing a referenced group is blocked and identifies the
  references; removing an unreferenced group requires confirmation.

## Open decisions and exclusions

Decide the data-set presentation before its implementation. Loops, nested
reuse, execution previews, and secret-value storage are outside scope.

Estimates use the assumptions in the [Phase 2 overview](Phase-2-visual-authoring.md); re-estimate before starting. Tasks remain unverified until completion evidence is recorded.
