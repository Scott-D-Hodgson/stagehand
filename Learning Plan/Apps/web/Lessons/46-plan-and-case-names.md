# Lesson 46: Plan and Case names

> “How can a plan have a readable title without changing its identity?” — Naomi “Name Navigator” Nguyen, Developer

[Previous: Case retries and checkpoints](45-case-retries-and-checkpoints.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)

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

The schema and editor tests cover optional names and independent copies. The
browser check exercises applying both Plan defaults, navigation and panel
gates, Case naming, recovery, ZIP export/import, and clearing names. It uses
Bootstrap modal doubles, so a real-dialog visual review remains useful.

## Try it

Open a plan without names and note the ID headings. Enter a Plan name and a
Case name, apply each, then navigate between them. Refresh and restore the
draft; export and import a ZIP and check both names. Clear one name and apply:
the heading should return to its ID. Try changing a name and switching panels
without applying, then cancel the discard confirmation.

## You are ready when

- You can explain why adding or clearing a name does not rename an ID.
- You can identify which fields are applied together on the Plan and Case.
- You can describe what the automated recovery and ZIP check verifies, and
  what still needs a real-dialog review.

[Previous: Case retries and checkpoints](45-case-retries-and-checkpoints.md) · [Course outline](../README.md) · [Next: Skill check](../quiz.md)
