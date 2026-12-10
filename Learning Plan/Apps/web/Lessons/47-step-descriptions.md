# Lesson 47: Step descriptions

[Previous: Plan and Case names](46-plan-and-case-names.md) · [Course outline](../README.md) · [Next: Step model boundaries](48-fill-step-model-boundaries.md)

Each Step may have an optional non-empty plain-text `description`. This includes
Case Steps, Steps authored in shared groups, shared-group reference Steps, and
retry checkpoints. It supplies context without changing the action or how it
executes. Wait descriptions are edited separately on each Wait page.

Delay, Locator, and Page-state Waits each accept an optional non-empty
plain-text description. A Wait's description stays in its local form until
Apply; clearing or entering only whitespace removes it. View mode presents it
as text. It travels with its Wait when the parent Step is cloned or exported.

Open a Step and enter a description in its Default panel. The multiline field
is local until the panel's Apply action saves it together with the other Default
values. Empty or whitespace-only text removes the description on Apply. View
mode presents the description as text. A retry checkpoint card now opens a Step
page for this purpose; creating a checkpoint still adds the marker immediately.

An unapplied description prompts for confirmation when leaving the Step or
selecting another panel. Cancel keeps the text; confirming discards it. Applying
a different panel or changing a Wait must not silently save the description.
Cloning an applied Step copies its description. Recovery and portable ZIPs
retain descriptions as part of the Step data.

The schema test checks accepted and invalid descriptions across Step types,
including a shared-group reference and checkpoint. Browser checks exercise a
Navigate Step and Case and shared-group checkpoints, including Apply, a panel
and navigation prompt, cloning, recovery, and export. The browser checks use
Bootstrap doubles; they do not establish the real-dialog presentation or cover
every Step type in both interface languages.
Schema tests also check descriptions on all three Wait types. The shared-Step
browser flow applies descriptions to each type and checks them in the exported
bundle after cloning the parent Step. The owner reported all tests passed; a
real-dialog review and a separate Wait-description recovery walkthrough remain
outstanding.

## Try it

Add a multiline description to a Navigate Step and apply it. Change it again,
try to select another panel, and cancel the confirmation. Return to the Case,
clone the Step, and inspect both descriptions. Add a description to a shared
checkpoint, then check recovery and a ZIP export/import with synthetic data.
Add and apply a description on each supported Wait type, clone its parent Step,
and inspect the descriptions after recovery and a ZIP round trip.

## You are ready when

- You can identify when a description enters the underlying Step data.
- You can explain how a checkpoint's page relates to its immediately added marker.
- You can distinguish the automated checks from the remaining manual review.

[Previous: Plan and Case names](46-plan-and-case-names.md) · [Course outline](../README.md) · [Next: Step model boundaries](48-fill-step-model-boundaries.md)
