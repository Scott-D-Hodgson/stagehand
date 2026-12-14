# Lesson 48: Step model boundaries

[Previous: Step descriptions](47-step-descriptions.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)

The authored `AssertHtmlStep`, `AssertTextStep`, `AssertValueStep`, `ClickStep`, `FillStep`, `NavigateStep`,
`SelectOptionStep`, and `TypeStep` types are exported by `@stagehand/plan-schema`. They describe portable plan fields: an
action and required description, plus optional waits, variables, and timeout. Click, Fill,
Select option, and Type have locators and scrolling settings; Fill and Type have literal or
variable values. Navigate has a separate HTTP/HTTPS protocol and literal or
variable address. Select option has exactly one Value or Label, each accepting a
literal or variable reference. Their declarations are maintained alongside the JSON Schema;
they are not generated from it. Runtime validation remains necessary for imported
JSON. The Step definitions live under `src/steps`; individual shared locator
types live under `src/locators`, and Wait definitions live under `src/waits`.
The editor's Role-based Step forms derive their locator fields from the shared
`RoleLocator`, while retaining editable form values. Assert text, Assert HTML, and Assert value
use the shared `ExpectedValue` type for their default and locale entries, which
can contain literal values or variable references.

`RetryCheckpointStep` is a simpler authored marker with a required description;
it has no locator or waits. Its editor draft can retain invalid recovered fields
for repair. The chooser creates an authored checkpoint, its card and dedicated
page receive the draft, and the parent applies the page's description edits.
Its creation dialog requires a description before adding the marker.

Waits use individually named authored types in `src/waits`, with separate
editor draft files, creation dialogs, and type-specific detail pages and
components. Each editor draft identifies its own Wait type for mixed lists. These
identifiers are not runtime schema validation. Entries the editor cannot handle
remain visible and are retained during list updates; see
[Lesson 35](35-interaction-wait-authoring.md).

The owner reported all requested checks passed for the separate locator types
and reusable Case schema definitions. This establishes neither browser-element
matching nor a manual verification of every locator form.

`SharedStepsReference` is an authored marker containing a group identifier and
required description. Its selection dialog emits an authored reference; the
card and dedicated page receive a recoverable draft. Editing the group from the
card preserves the reference's other fields, including its description. The
page keeps changes local until Apply and previews the selected group's Steps.

The web editor's `FillStepDraft` identifies a Fill action while allowing its
other fields to be incomplete or unrecognised. This allows recovery data to be
retained without claiming it is a valid authored Step. The Fill page and card
receive a draft, while `FillStepForm` represents the dialog's editable fields.
After validation, the dialog emits an authored `FillStep`. The page sends a
replacement draft to its parent, and Apply retains the existing document and
recovery boundary. Type, Click, Navigate, and Select option follow the same
pattern with their own draft and form types. Fill, Navigate, Select option, and
Type use shared interaction controls. The Select option page removes the
opposite selection field when the mode changes.

Assert text, Assert HTML, and Assert value follow the same authored, draft, and form boundaries. Each page
keeps an unapplied literal locale map when switching temporarily to a variable;
switching back restores it. Applying a variable-backed default removes the
Step's literal overrides so the variable supplies its own localized values.
The Locales panel coordinates individual override edits with the parent. Assert
HTML retains multiline fields for its expected markup.
Assert value also has an independent optional associated-label expectation;
its form and locale overrides remain separate from the expected-value form.

The runner's Fill and Type Steps are separate execution representations: their
values are resolved to strings before execution. Do not use those types to
describe authored variable references. Click has a separate runner type too,
although it has no text value to resolve. Navigate's runner type similarly
uses a resolved address. Select option also has a runner execution type, with
its selection resolved before execution. Other Step types have not yet been
migrated to this pattern.

The editor tests check draft identification and a typed authored example
against the runtime schema. Browser tests create and edit Click, Fill, Navigate,
Select option, and Type Steps through their dialogs, cards, and pages; the Type and Navigate
checks exercise variable references and export, and the Click and Navigate
checks cover retained settings. The Select option check covers switching modes,
a variable-backed label, retained settings, and export. The Assert text check
covers literal and variable switching, locale overrides, retained settings,
creation, and export. The Assert HTML browser check exercises the same boundaries
with markup in its default and localized expectations. The Assert value browser
check also exercises associated-label variable switching and its locale overrides.
They use Bootstrap doubles and do not replace a manual
review of real dialogs, invalid recovered data, or every locator and variable
combination. The owner reported the tests passed after the shared type-file
move, and reported all requested checks passed for the Click and Navigate
refactors and subsequently reported all checks passed for Select option. During
Navigate verification the new browser test initially failed;
the dialog also displayed an error on blur even without validation issues. The
display was corrected, and the owner subsequently reported all tests passed.
The Assert text browser check initially failed to locate the rendered locale
value; after its locator was corrected, the owner reported all tests passed.
The owner also reported all requested checks passed for the Assert HTML refactor.
The owner subsequently reported all requested checks passed for Assert value.
Checkpoint model tests distinguish a draft from a valid authored marker; the
browser checks cover Case and shared-group checkpoints, including an unapplied
description, ordering, cloning, recovery, and export. The owner reported all
requested checks passed for the checkpoint refactor. Shared-reference tests
cover draft identification, selection and editing, description preservation,
preview, ordering, cloning, missing groups, recovery, and export. After a
type-check error and an ambiguous browser-test locator were addressed, the
owner reported all tests passed. Browser tests use modal doubles.

## Try it

Find `FillStep`, `FillStepDraft`, `FillStepForm`, and their Click, Navigate,
Select option, Type, Assert text, Assert HTML, and Assert value equivalents in the source. Trace a Step through the dialog's Save event
and the page's Apply action.
Compare that flow with the checkpoint chooser and its description-only page,
then trace a Shared Steps reference from its selection dialog to its page.
Compare an authored variable reference with the resolved runner value, then
explain why a recovered draft cannot simply be asserted to be valid.

## You are ready when

- You can locate the authored, draft, form, and execution representations.
- You can describe where runtime validation is needed and why.
- You can explain which parts of the editor have and have not been migrated.

[Previous: Step descriptions](47-step-descriptions.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)
