# Lesson 44: Shared-step groups

[Previous: Feature visibility](43-feature-visibility.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)

## Goal

Understand how the editor creates and presents the first part of a reusable shared-step group, and distinguish it from the authoring work still to come.

## From the plan to a group

Enable **Shared Steps** in the header's **Features** dialog. The Plan page then shows a responsive card for each group. Its decorative watermark mixes icons for the group's step types, or uses an empty-set icon for a group without steps; Case cards use the same convention. In Edit mode, Add opens a dialog for a group name. The name is trimmed, must not be empty, and cannot duplicate an existing group name. Creating the group adds an empty list; cancelling leaves the plan unchanged.

The plan's `sharedSteps` property maps each group name to a list of step objects. The creation service returns an updated plan rather than changing the original or overwriting an existing group. The editor's normal recovery and portable-export paths carry the resulting plan data. Hiding the feature leaves the groups in the plan; a warning can reveal the controls again.

Open a group card to see its steps. The group page reuses the Case step cards and dialogs for adding, editing, cloning, removing, and reordering supported steps. A step's page also supports its Before and After waits. A Return link goes back to the group or Plan page. When recovering a draft, valid group, step, and wait routes can be restored; missing descendants fall back to their nearest valid parent.

With Shared Steps enabled, choose it from a Case's step chooser and select an existing group. The Case stores its identifier, so changing the group definition does not require copying its steps into each Case. The reference step page previews the selected group's cards read-only, using the calling Case's variable context. Choosing another group updates the preview; Apply saves the selection. A missing group is identified on the Case and reference cards and its step page, where the author can select an available group. Group rename and removal, including their dependency protections, remain future work. The shared contract allows one level of reuse; a shared group cannot call another group.

## Try it

1. Enable Shared Steps, add a group, and open its card. Add a Navigate step, edit its address, then clone and reorder it. Confirm Return leads back to the plan.
2. Try a blank name and an existing name. Confirm the group cannot be created and an existing group is not replaced.
3. Hide Shared Steps and use the plan warning to enable it again. Confirm the group still appears.
4. Export a synthetic plan, inspect its `sharedSteps` entry, and restore a local copy. Do not include secret values in examples.
5. In a Case, add a Shared Steps reference, select the group, and change the selection on the reference step page. Check the read-only preview before applying it. Confirm that Apply changes the Case reference without changing the group's definition.

The focused unit tests cover group creation, updates, the nested-call guard, missing references, and recovery-route selection. Browser tests cover group-step authoring, Case references, recovery of a missing reference, ZIP export, read-only previews, and watermark icon selection using modal and toast test doubles. Inspect the actual Bootstrap presentation, Font Awesome rendering, and other step types manually.

## You are ready when

- You can explain where a shared-step group is stored and why its name must be unique.
- You can explain what the feature switch hides and what it leaves unchanged.
- You can distinguish authoring a group's steps from referencing that group in a Case.

[Previous: Feature visibility](43-feature-visibility.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)
