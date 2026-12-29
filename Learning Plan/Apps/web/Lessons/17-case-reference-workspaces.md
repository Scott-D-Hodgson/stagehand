# Lesson 17: Case-reference workspaces

> “Keep the case and the work it contains together.” — Dana “Draft” Ellis, Developer

[← Previous: Step reordering](16-step-reordering.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)

Each Case reference is a Bootstrap card on the Plan page. Its link opens a
dedicated Case page rather than expanding an editing workspace inside the card.

## Context without clutter

The card shows the Case name and description, followed by its Step names.
Shared-step references include a nested list of the group's Step names. The
Case page contains the reference path, Case ID, validation feedback, numbered
Step cards, and step-authoring actions.

## Independent header actions

Promote, Demote, and Remove are independent buttons in the card footer. Their
clicks do not open the Case page. Reference movement returns a new plan draft
and uses stable path keys so Vue can animate the cards moving into their new
positions without changing the selected case data.

## Theme-aware presentation

Cards use Bootstrap's theme-aware body colours, which adapt to the selected
light or dark theme. Their decorative staggered watermark uses the Case's Step
icons and is hidden from assistive technology.

When a case has an invalid authored step, its card instead receives the
theme-independent danger border. This remains visible while the workspace is
on the Plan page, directing the author to the Case that needs attention.

## Try it

Create two references. Open one, add a Step and a shared-step reference, then
return to the Plan and inspect the nested summary. Use Promote, Demote, and
Remove without opening a card unintentionally. Switch between light and dark
themes, refresh, and restore the local recovery copy.

## You are ready when

- You can explain why the Case card summarizes shared Steps without embedding their forms.
- You know why footer actions must not navigate to the Case page.
- You can choose theme-aware Bootstrap tokens instead of fixed light/dark
  utilities for an active state.

[← Previous: Step reordering](16-step-reordering.md) · [Course outline](../README.md) · [Skill check →](../quiz.md)
