# Lesson 45: Case retries and checkpoints

> “How can an author choose where a Case retries without changing its data until Apply?” — Renee “Retry Ranger” Ross, Developer

[Previous: Shared-step groups](44-shared-step-groups.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)

## Case defaults

The Case Default panel shows **Additional retries**. An omitted count displays
as zero, meaning no additional attempts. Enter a non-negative safe integer;
blank, negative, fractional, and oversized values are invalid. Feedback appears
on blur and Apply is disabled until the form is valid and changed.

The Case ID and retry count are local form values until Apply saves them
together. If the author tries to leave the route or change panels with an
unapplied change, a confirmation offers to discard it. The editor retains the
other Case settings during this update. The count is a literal value, not a
variable reference.

## Checkpoint cards

Choose **Add** in the Case Steps section, then select **Retry checkpoint**.
There are no additional fields, so selection immediately adds the marker. Its
read-only card has no dedicated Step page or Edit action; it can be promoted,
demoted, cloned, and removed using the existing confirmation dialogs.
Checkpoints are retained by browser-local recovery and valid ZIP export/import.
The schema also permits them within shared-step groups, but the group chooser
does not yet author them.

The runner uses the Case-wide retry count and latest reached checkpoint while
the session remains open. If a failed attempt leaves the page closed or
Chromium disconnected, a remaining retry starts from the Case beginning in a
replacement session. See the [M16 work plan](../../../../Planning/Work%20Plan/M16-retries-notifications-and-scheduled-execution.md)
for remaining verification and scheduled-execution work.

## Try it

In a synthetic Case, enter an invalid retry count and blur the field. Correct it,
change the Case ID, and apply both. Add two checkpoints, promote one, clone it,
then remove one after confirmation. Export the plan and inspect its Case JSON;
restore the browser-local draft and confirm the count and steps remain.

## You are ready when

- You can explain why Apply is disabled for an invalid or unchanged form.
- You can identify the retry count and checkpoint markers in a Case document.
- You can distinguish implemented Case authoring from future shared-group authoring.
- You can describe what the browser test verifies and why its Bootstrap modal doubles do not replace a manual dialog review.

[Previous: Shared-step groups](44-shared-step-groups.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)
