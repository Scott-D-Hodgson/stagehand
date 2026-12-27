# Lesson 47: Step descriptions

> "When does a Step description become part of the plan?" - Dana "Details" Roy, Developer

[Previous: Plan and Case names](46-plan-and-case-names.md) · [Course outline](../README.md) · [Next: Step model boundaries](48-fill-step-model-boundaries.md)

Every Step requires a non-blank name and a plain-text `description` containing at least one non-whitespace character. This includes
Case Steps, Steps authored in shared groups, shared-group reference Steps, and
retry checkpoints. It supplies context without changing the action or how it
executes. The Step card shows the name and description before its wait, locator,
and value summaries. Wait descriptions are edited separately on each Wait page.

Delay, Locator, Page-state, and Clock-time Waits each accept an optional non-empty
plain-text description. A Wait's description stays in its local form until
Apply; clearing or entering only whitespace removes it. View mode presents it
as text. It travels with its Wait when the parent Step is cloned or exported.

Enter a description in the creation dialog; Save remains disabled until it is
valid. A retry checkpoint has its own creation dialog. On the Step page the
description appears below the heading, before the accordion. Edits remain
local until its Apply button is used, which is disabled for blank or whitespace-only
text. View mode presents the description as text.

An unapplied description prompts for confirmation when leaving the Step.
Cancel keeps the text; confirming discards it. Applying
a different panel or changing a Wait must not silently save the description.
Cloning an applied Step copies its description. Recovery and portable ZIPs
retain descriptions as part of the Step data. Existing v1 plans missing a Step
description must be updated before validation or export.

The schema test checks accepted and invalid descriptions across Step types,
including a shared-group reference and checkpoint. Browser checks exercise a
Navigate Step and Case and shared-group checkpoints, including Apply, a
navigation prompt, cloning, recovery, and export. The browser checks use
Bootstrap doubles; they do not establish the real-dialog presentation or cover
every Step type in both interface languages.
Schema tests also check descriptions on all three Wait types. The shared-Step
browser flow applies descriptions to each type and checks them in the exported
bundle after cloning the parent Step. The owner reported all tests passed; a
real-dialog review and a separate Wait-description recovery walkthrough remain
outstanding.

## Try it

Create a Navigate Step with a multiline description. Change it on the Step page,
try to leave, and cancel the confirmation; then apply it. Return to the Case,
clone the Step, and inspect both descriptions. Add a description to a shared
checkpoint, then check recovery and a ZIP export/import with synthetic data.
Add and apply a description on each supported Wait type, clone its parent Step,
and inspect the descriptions after recovery and a ZIP round trip.

## You are ready when

- You can identify when a description enters the underlying Step data.
- You can explain why a checkpoint cannot be created without a description.
- You can distinguish the automated checks from the remaining manual review.

[Previous: Plan and Case names](46-plan-and-case-names.md) · [Course outline](../README.md) · [Next: Step model boundaries](48-fill-step-model-boundaries.md)
