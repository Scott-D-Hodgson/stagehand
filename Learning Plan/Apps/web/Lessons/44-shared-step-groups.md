# Lesson 44: Shared-step groups

> “How can I reuse a group of Steps without copying it into every Case?” — Greta “Group Guide” Morin, Developer

[Previous: Feature visibility](43-feature-visibility.md) · [Course outline](../README.md) · [Next: Case retries and checkpoints](45-case-retries-and-checkpoints.md)

## Goal

Understand how the editor creates and describes reusable shared-step groups, and how their descriptions remain attached through later edits.

## From the plan to a group

Enable **Shared Steps** in the header's **Features** dialog. The Plan page then shows a responsive card for each group, with its name, description, step count, and step names. Its decorative staggered watermark mixes icons for the group's step types, or uses an empty-set icon for a group without steps. In Edit mode, Add opens a dialog for a group name and description. The name is trimmed, must not be empty, and cannot duplicate an existing group name. The description must contain non-whitespace text. Creating the group adds an empty list and its description; cancelling leaves the plan unchanged.

The plan's `sharedSteps` property maps each group ID to a list of Step objects. `sharedStepsDescriptions` maps that same ID to its required description. The editor's normal recovery and portable-export paths carry both. Hiding the feature leaves the groups in the plan; a warning can reveal the controls again.

The shared runtime validator requires a non-blank description for every group. An older ZIP without those descriptions cannot be imported until updated. A recovered local draft can be repaired in the editor: open Shared Steps on the Plan page, where a count and red card borders identify missing descriptions.

Open a group card to edit its name and description beneath the heading. They form one validated form: changes remain local until Apply, and a dirty form prompts before navigation. Applying a rename updates the group and its references together. The Steps accordion starts open and can be collapsed. The group page reuses the Case step cards, creation dialogs, and Step pages for adding, editing, cloning, removing, and reordering supported steps. A step's page also supports its Before and After waits. A Return link goes back to the group or Plan page. When recovering a draft, valid group, step, and wait routes can be restored; missing descendants fall back to their nearest valid parent.

The group chooser also offers **Retry checkpoint**. It adds a marker card with
ordering, clone, and confirmed removal actions. Its creation dialog requires a
description, which can be applied again on its Step page. A Case that calls the group uses the marker through its
reference.

With Shared Steps enabled, choose it from a Case's step chooser and select an existing group. The Case stores its identifier, so changing the group definition does not require copying its steps into each Case. The reference step page previews the selected group's cards read-only, using the calling Case's variable context. Choosing another group updates the preview; Apply saves the selection. A missing group is identified on the Case and reference cards and its step page, where the author can select an available group. Renaming a group updates its references in the same editor draft; removal is blocked while any references remain, and otherwise requires confirmation. The shared contract allows one level of reuse; a shared group cannot call another group.

On the Case page, a reference card lists the group's Step names, or shows
“No steps” for an empty group. Bulk Selection offers another way to create a
group: select consecutive Step cards, choose **Convert to Shared Step**, and
enter the group and replacement Case Step names and descriptions. The editor
moves the selected Steps in order and updates the group and Case together, so
their waits and other settings travel with them. A warning explains why a
nonconsecutive selection, a shared reference, or a Step with its own variables
cannot be converted; the selection remains available for correction.

Bulk Selection can also delete any selected Case Steps, including a
nonconsecutive selection, after confirmation. Removing a reference this way
does not remove the shared group it calls. Both operations check for changes
before applying the confirmed action.

The group page's **Matching cases** accordion shows a count and links to Cases
in the Plan that directly reference the group. A Case appears once even when it
calls the group multiple times. Missing Case documents cannot appear until
their drafts are available; the list describes references in the current draft,
not proof that execution reaches them.

Rename the group on its page. The name rules are the same as for creation, and the group, its description, and all matching Case references change together. The group card's Remove action identifies each blocking document and step path when the group is referenced. After those references are removed or changed, a confirmation protects the group from accidental deletion. The dependency check also accounts for an invalid nested call retained in a recovered draft; it does not permit creating nested calls.

## Try it

1. Enable Shared Steps, add a group, and open its card. Add a Navigate step, edit its address, then clone and reorder it. Confirm Return leads back to the plan.
2. Try a blank name, a blank description, and an existing name. Confirm the group cannot be created and an existing group is not replaced.
3. Hide Shared Steps and use the plan warning to enable it again. Confirm the group still appears.
4. Export a synthetic plan, inspect its `sharedSteps` and `sharedStepsDescriptions` entries, and restore a local copy. Do not include secret values in examples.
5. In a Case, add a Shared Steps reference, select the group, and change the selection on the reference step page. Check the read-only preview before applying it. Confirm that Apply changes the Case reference without changing the group's definition.
6. Reference one group from two Cases, including twice in one Case. Check that Matching cases shows two cards and follow one to its Case. Edit the group name and description together, apply them, and confirm both references change. Check that an invalid or duplicate name disables Apply and that unapplied edits prompt before navigation. Try to remove the referenced group, inspect the blocking paths, then remove an unreferenced group using the confirmation. Restore and export the resulting synthetic plan.
7. Select a consecutive range of Case Steps and convert it into a group. Check
   the replacement reference and the group's Step order, then export the plan.
   Try a nonconsecutive selection and a shared reference; read the warning and
   correct the selection. Cancel and confirm bulk deletion with synthetic data.

The focused unit tests cover group creation and updates, distinct Case matches,
rename and removal dependencies, the nested-call guard, missing references, and
recovery-route selection. Browser tests cover Matching Cases counts and links,
group-step authoring, Case references, a rename across two Cases, blocked and
confirmed removal, recovery, ZIP export, read-only previews, and watermark icon
selection using modal and toast test doubles. The owner reports that the tests
passed for this slice. Inspect the actual Bootstrap presentation, Font Awesome
rendering, other step types, and two-tab conflict behaviour manually.
Focused tests for Bulk Selection and conversion, and browser coverage for the
updated group card and combined details form, have been added. The owner
reported that tests passed for the earlier Case-reference card changes;
dev-container checks for the Plan-card and combined form changes, and their
manual review, remain pending.

## You are ready when

- You can explain where a shared-step group and its required description are stored, and why its name must be unique.
- You can explain what the feature switch hides and what it leaves unchanged.
- You can distinguish authoring a group's steps from referencing that group in a Case.
- You can explain how a rename preserves references and why removal may be blocked.
- You can explain why shared-group conversion needs consecutive eligible Steps
  and why deleting a reference leaves its group intact.

[Previous: Feature visibility](43-feature-visibility.md) · [Course outline](../README.md) · [Next: Case retries and checkpoints](45-case-retries-and-checkpoints.md)
