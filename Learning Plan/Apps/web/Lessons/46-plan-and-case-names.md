# Lesson 46: Plan and Case names

> “How can a plan have a readable title without changing its identity?” — Naomi “Name Navigator” Nguyen, Developer

[Previous: Case retries and checkpoints](45-case-retries-and-checkpoints.md) · [Course outline](../README.md) · [Next: Step descriptions](47-step-descriptions.md)

Plans and Cases require an ID and may also have a non-empty `name`. The ID
continues to identify the document; the name gives authors a readable label.
Existing documents without a name remain valid. The editor uses the name in
headings, breadcrumbs, and Case cards when present, and falls back to the ID
when it is absent.

The Plan Default panel holds the name and, when enabled, the plan locale. One
Apply action saves them together. The Case Default panel applies its name with
the Case ID and retry count. Changing panels or navigating away from an
unapplied Default form asks before discarding the edits. Empty or whitespace-only
name input clears the optional name when applied. Applied names are copied into
local recovery and portable ZIP bundles; they do not change reference paths or
the Case ID.

Plans and Cases can also have an optional plain-text `description`, edited in
the same Default form as the name. It can span multiple lines and is displayed
as text in View mode. Applying an empty or whitespace-only description removes
it; cancelling a dirty form leaves the saved description unchanged. Applied
descriptions survive recovery and ZIP export/import. Step descriptions are
covered in the next lesson; Wait descriptions remain future work.

The schema and editor tests cover optional names and independent copies. The
browser check exercises applying both Plan defaults, navigation and panel
gates, Case naming, recovery, ZIP export/import, and clearing names. It uses
Bootstrap modal doubles, so a real-dialog visual review remains useful.
The browser check also covers multiline descriptions, dirty-form confirmation,
clearing a description without clearing its name, and recovery and ZIP round
trips. Its modal doubles do not establish the real-dialog presentation.

## Try it

Open a plan without names and note the ID headings. Enter a Plan name and a
Case name, apply each, then navigate between them. Refresh and restore the
draft; export and import a ZIP and check both names. Clear one name and apply:
the heading should return to its ID. Try changing a name and switching panels
without applying, then cancel the discard confirmation.
Add multiline descriptions to the Plan and Case, apply and inspect them in
View mode, and check that recovery and a ZIP round trip retain them. Clear one
description and confirm the name remains.

## You are ready when

- You can explain why adding or clearing a name does not rename an ID.
- You can identify which fields are applied together on the Plan and Case.
- You can explain how descriptions differ from names and how clearing one works.
- You can describe what the automated recovery and ZIP check verifies, and
  what still needs a real-dialog review.

[Previous: Case retries and checkpoints](45-case-retries-and-checkpoints.md) · [Course outline](../README.md) · [Next: Step descriptions](47-step-descriptions.md)
