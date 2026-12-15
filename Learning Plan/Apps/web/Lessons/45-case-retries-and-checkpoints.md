# Lesson 45: Case retries and checkpoints

> “How can an author choose where a Case retries without changing its data until Apply?” — Renee “Retry Ranger” Ross, Developer

[Previous: Shared-step groups](44-shared-step-groups.md) · [Course outline](../README.md) · [Next: Plan and Case names](46-plan-and-case-names.md)

## Case defaults

The Case form above the accordion shows **Additional retries**. An omitted count displays
as zero, meaning no additional attempts. Enter a non-negative safe integer;
blank, negative, fractional, and oversized values are invalid. Feedback appears
on blur and Apply is disabled until the form is valid and changed.

The Case ID, name, description, and retry count are local form values until
Apply saves them together. ID, name, and description must be non-blank. If the
author tries to leave the route with an unapplied change, a confirmation offers
to discard it. The editor retains the
other Case settings during this update. The count is a literal value, not a
variable reference.

## Checkpoint cards

Choose **Add** in the Case Steps section, then select **Retry checkpoint**.
A dialog requires a description before adding the marker. Its card links to a
dedicated Step page where that description can be edited and applied; the card has no separate Edit
action. It can be promoted, demoted, cloned, and removed using the existing
confirmation dialogs.
Checkpoints are retained by browser-local recovery and valid ZIP export/import.
The shared-group chooser offers the same checkpoint card and controls. A Case
can call that group without copying the marker into its own step list.

## Case notifications

Enable **Notifications** in Features to show the Case Notifications panel.
If the feature is hidden while a Case has notification settings, a warning
offers to enable it; hiding the feature does not remove the settings.
The panel optionally records an IFTTT event name and
the name of the environment variable containing the webhook key. Enter the
variable name, not the secret itself. The editor validates both names on blur;
Apply saves a valid change to the draft and navigation asks before discarding an
unapplied change. Turning off the switch within the panel and applying removes
the notification configuration while preserving the other Case settings. The
CLI reads the key from its environment and reports notification-delivery
failures separately from the Case outcome.

The runner uses the Case-wide retry count and latest reached checkpoint while
the session remains open. If a failed attempt leaves the page closed or
Chromium disconnected, a remaining retry starts from the Case beginning in a
replacement session. See the [M16 work plan](../../../../Planning/Work%20Plan/M16-retries-notifications-and-scheduled-execution.md)
for remaining verification and scheduled-execution work.

## Try it

In a synthetic Case, enter an invalid retry count and blur the field. Correct it,
enter a Case ID, name, and description, then apply the form. Add two checkpoints, promote one, clone it,
then remove one after confirmation. Export the plan and inspect its Case JSON;
restore the browser-local draft and confirm the count and steps remain.
Add a checkpoint to a shared-step group and reference that group from a Case.
Open the checkpoint, apply a description, and check the Case preview. Confirm
the marker and description survive recovery and a ZIP export/import round trip.
Enable Notifications in Features, configure a synthetic event and environment
variable name, and apply. Hide the feature and use the warning to reveal it
again; confirm the settings remain. Turn off the panel's notification switch,
apply, and confirm the other Case settings remain.

## You are ready when

- You can explain why Apply is disabled for an invalid or unchanged form.
- You can identify the retry count and checkpoint markers in a Case document.
- You can explain how Case and shared-group checkpoint authoring differ from a Case's reference to a group.
- You can distinguish hiding notification controls from removing the Case's notification configuration, and know where the key belongs.
- You can describe what the browser test verifies and why its Bootstrap modal doubles do not replace a manual dialog review.

[Previous: Shared-step groups](44-shared-step-groups.md) · [Course outline](../README.md) · [Next: Plan and Case names](46-plan-and-case-names.md)
