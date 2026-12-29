# Lesson 8: Case-reference authoring

> “A reference is not a case document. It is the plan's deliberate pointer to one.” — Dana “Draft” Ellis, Developer

[← Previous: recovery gate](07-recovery-gate.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)

M9 begins controlled plan authoring without inventing a new contract. A version
1 plan stores each case reference as a `path` in its `cases` array. The current
editor can add, edit, and remove that path while preserving all other draft
values immutably. Each new reference has an in-memory version 1 case document
with an independently editable ID and an empty `steps` array. Export writes the
plan and referenced Case documents into a portable ZIP; authoring a reference
does not create a separate file on the local filesystem.

Each reference appears as a navigable Plan-page card. The card shows the Case
name, description, and ordered Step names, including nested shared-group Steps.
Add opens a creation dialog. The Name field offers a filename-safe suggestion
such as `cases/landing-page.json`; the author can change the reference path
before saving. Open the card to edit that path with the Case's default fields.
Apply validates and saves the path and Case changes together, while duplicate
paths are rejected. The filename suggestion is an authoring convenience, not a
claim that the referenced file exists.

Removing a reference uses a Bootstrap confirmation dialog rather than a
browser-native prompt. This makes the behaviour consistent with the editor's
presentation and leaves room for clear localized wording. The plan/case bundle
helpers return new objects, allowing IndexedDB autosave and the multi-tab
conflict logic established in M8 to observe the complete changed draft. Earlier
recovery records contained only the plan. On load, Stagehand retains each
legacy reference and creates an empty case document with a filename-derived ID.

## Try it

Add a reference using a multi-word case name. Explain how its suggested path is
made filename-safe. Open the Case, change its ID and reference path, and apply
both changes. Return to the Plan and inspect its Step list. Refresh and restore
the local recovery copy.
Confirm that the author must explicitly confirm removal.

## You are ready when

- You can distinguish a case-reference path from a case document.
- You know why a filename suggestion must remain editable.
- You can explain why immutable updates matter to recovery and conflict handling.

[← Previous: recovery gate](07-recovery-gate.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)
