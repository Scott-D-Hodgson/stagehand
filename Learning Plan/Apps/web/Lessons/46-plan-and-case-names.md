# Lesson 46: Plan and Case names

> “How can a plan have a readable title without changing its identity?” — Naomi “Name Navigator” Nguyen, Developer

[Previous: Case retries and checkpoints](45-case-retries-and-checkpoints.md) · [Course outline](../README.md) · [Next: Step descriptions](47-step-descriptions.md)

Plans and Cases require an ID and may also have a non-empty `name`. The ID
continues to identify the document; the name gives authors a readable label.
Existing documents without a name remain valid. The editor uses the name in
headings, breadcrumbs, and Case cards when present, and falls back to the ID
when it is absent.

The Plan form above the accordion holds the name, description, and, when
enabled, the plan locale. Apply saves them together and requires a non-blank
name and description. On the Case page, the ID, name, description,
and retry count appear beneath the heading and are applied together. The Case
form requires a non-blank name and description, even though the shared schema
accepts Cases without them. The fields show validation on blur and Apply is
disabled until the form is valid. A dirty Case form asks before navigation.
Applied names do not change reference paths or document IDs.

Plans and Cases can also contain a plain-text description. The Plan and Case forms require a non-blank description when applied. Both
support multiline text and View mode presents it as text. Applied values survive
recovery and portable ZIP export/import. Step and Wait descriptions are covered
in the next lesson.

The schema tests cover optional names and descriptions. Browser checks exercise
applying values, dirty-form confirmation, Case validation, recovery, and ZIP
export/import. They use Bootstrap modal doubles and do not replace a real-dialog
visual review.

## Try it

Open a plan and Case without names and note the ID headings. Enter and apply a
Plan name and description. On the Case page, enter an ID, name, description, and retry count,
then apply them. Check that a blank Case name or description shows feedback on
blur and disables Apply. Refresh and restore the draft; export and import a ZIP
and check the applied values. On the Plan page, enter a blank name or description
and confirm feedback appears on blur and Apply is disabled.

## You are ready when

- You can explain why adding or clearing a name does not rename an ID.
- You can identify which fields are applied together on the Plan and Case.
- You can explain the Case form requirements and the schema's compatibility with older documents.
- You can describe what the automated recovery and ZIP check verifies, and
  what still needs a real-dialog review.

[Previous: Case retries and checkpoints](45-case-retries-and-checkpoints.md) · [Course outline](../README.md) · [Next: Step descriptions](47-step-descriptions.md)
