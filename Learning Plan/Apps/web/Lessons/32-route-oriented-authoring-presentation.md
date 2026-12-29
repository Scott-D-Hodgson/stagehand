# Lesson 32: Route-oriented authoring presentation

[← Previous: Cloudflare Pages editor deployment](31-cloudflare-pages-editor-deployment.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)

## Goal

Understand why the editor presents one plan, case, step, or wait context at a time
instead of nesting editable cards inside one another.

## One context per route

Vue Router separates the editor into five contexts:

- `/` is the recovery-aware Home route. It offers New and Import, and adds
  Recover only when startup finds a readable local draft.
- `/plan` presents the Plan identity and core fields above independently
  expandable Case, Shared Step, Variable, Accessibility, Browser, and Override
  sections, subject to feature visibility.
- `/plan/card/:cardIndex` presents the indexed Case ID, its settings, and
  responsive Step summary cards.
- `/plan/card/:cardIndex/step/:stepIndex` presents the indexed step action and
  its fields, which are editable in Edit mode and shown as read-only summaries
  in View mode.
- `/plan/card/:cardIndex/step/:stepIndex/wait/:position/:waitIndex` presents
  one interaction wait. Its `position` is either `before` or `after` and gives
  breadcrumb context without becoming another navigable document level.

The shell derives a Plan → Case → Step breadcrumb from the active route.
Wait routes add a Before or After context and indexed wait. Each card links to
its next more-specific route, so browser Back returns from a Wait to its Step,
then to its Case and Plan. This gives a phone-sized viewport one focused editing
surface rather than several levels of shrinking cards.

## What belongs where

Plan and Case pages own their settings. The Plan form applies a required name,
description, and visible locale; its ID remains displayed. Cases, Shared Steps,
Variables, Accessibility, Browser, and Overrides start collapsed. Their open
state is retained while navigating the active plan and resets on a confirmed
New or Import. The browser requests confirmation before an external navigation
would discard unapplied Plan form edits.
The Case form sits above independently
expandable Steps, Accessibility, Notifications, Browser, and Overrides sections.
These start closed and retain their state separately for each Case until the
plan is replaced. Creating a Case captures its required name and description,
and the browser warns before external navigation discards unapplied Case forms.
Its reference path, ID, name, description, and retry count are applied together;
the path must be non-blank and unique. Non-blank name
and description are required by the editor, while the schema permits omission.
Their cards are summaries: Step cards expose contextual Promote, Demote, Clone,
and Remove controls in Edit mode, but they do not expose nested step forms or
an Edit dialog. A selected step opens a dedicated Step
page, where its settings are organised into independently expandable accordion
sections that start collapsed and retain their open state when returning from a
Wait. Replacing the plan resets that state. Localized
assertions also expose a Locales section using the common locale-override
dialog. Before and After wait lists contain read-only cards that open
dedicated Wait pages for editing.

On a Step card, separate bodies present the description, ordered Before waits,
locator, value, and ordered After waits when each is available. This gives the
reader the execution sequence without embedding editable forms. A decorative
staggered watermark expands with the card and is hidden from assistive
technology; the written summary remains the meaningful content.

Plan-page Case cards show their name, description, and ordered Step names;
shared-group Steps appear in a nested list. A size-responsive mixed-action
watermark is decorative. The card opens the Case page, while its footer offers
Promote, Demote, and Remove where applicable. Reference paths are edited on the
Case page rather than in a card dialog.

Variable pages put the description and default fields above independent Locales,
Matching Steps, and Matching Cases accordion sections. Matching Cases links to
Cases with effective references to the Plan variable under the current locale
and default data set, including through shared Steps. This is a draft-based
preview, not evidence that every listed Case or Step will run. Locale additions,
edits, and removals are saved independently of unapplied default-field changes.

Plan, Case, and Shared Steps headings show counts for their child collections;
Wait and locale headings do likewise. A Case can also show an expanded structural
Step count when it references shared groups. This is not a prediction of how
many Steps execute after failures or retries. Empty collection messages are
available to assistive technology without adding visible clutter.

For locator-based Steps, both Add and quick-add first ask for a locator type,
then open that type's creation form. The Step's Locator section presents the
selected details directly; Change opens a type chooser and a separate form.
Applying a replacement locator does not apply unrelated pending edits. Assertion
locale changes likewise save independently; an associated-label base must first
be applied before its locales can be edited.

View/Edit remains temporary interface state. It changes the settings controls
for the route being viewed but does not enter the plan, case, or recovery
document. Summary cards remain links in either mode.

## Presentation and semantics

The sticky application brand is not the page heading. Each Home, Plan, Case,
Step, and recovery screen supplies the page-level `h1`; secondary headings
follow the context beneath it. Bootstrap display classes such as `h2` change
appearance only and do not replace semantic heading levels.

Card actions use small, outlined Bootstrap button groups. Dialog Cancel actions
use outlines, while Save, Create, Download, and destructive
confirmation actions retain their primary semantic emphasis.

## Verify before recording completion

1. Open Home and confirm Recover appears only for a discovered readable draft.
2. Create or import a plan, then follow Plan → Case → Step links and browser
   Back in reverse.
3. Check the Case and Step grids at a narrow and wide viewport.
4. Confirm a Step page edits only its selected step, including all three
   localized assertion Locales panels and its read-only Wait lists.
5. Switch View/Edit and confirm only the current route's settings controls
   change and the Step sections present read-only summaries in View mode.
6. Run the editor test, type-check, and production-build commands in the
   development container before claiming the slice is verified.
7. Compare a Step with waits and a locator to one without them. Check the
   order of the card bodies and the watermark at different viewport widths.

## Check your understanding

1. Why are Case and Step cards navigational summaries rather than containers
   for their descendant editable forms?
2. Which data must never store the current View/Edit mode?
3. Why should a persistent product brand not be the document `h1` for every
   route?

[← Previous: Cloudflare Pages editor deployment](31-cloudflare-pages-editor-deployment.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)
