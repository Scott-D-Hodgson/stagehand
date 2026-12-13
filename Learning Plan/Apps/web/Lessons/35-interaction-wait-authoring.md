# Lesson 35: Step-wait authoring and wait routes

[Previous: Step View/Edit summaries](34-step-view-edit-summaries.md) · [Course outline](../README.md) · [Skill check](../quiz.md)

## Goal

Understand how the editor authors ordered Step waits without returning
to nested editable cards on a small screen.

## Before and After lists

Navigate, Click, Type, Fill, Select option, Assert text, Assert HTML, and
Assert value Steps can have ordered waits before a Step, after it, or both.
Their Step page has a Waits pill beside its other settings. It presents separate
Before and After lists as read-only cards. The Wait list manages their order
and offers Promote, Demote, Edit, and Remove actions.

Runner-core executes Before waits in order, then the Step, then After waits.
A soft assertion records its diagnostic and still runs its After waits. A hard
action or assertion failure stops before those After waits. Navigate completes
at `domcontentloaded`; Before and After are the shared explicit wait mechanism
for every supported Step.

Remove does not change a list immediately. It opens the same static Bootstrap
confirmation pattern used for Step removal: **Please Confirm** asks “Remove
this wait?” before the editor deletes the selected item. Cancel leaves the
Before or After list unchanged.

Add first opens a type chooser. Authors select one of the currently supported
waits:

- CSS, XPath, Role, and Label Locator waits, each selecting its locator type
  in the chooser.
- Page state waits for the selected page state.
- Delay waits for a fixed number of milliseconds.
- Clock time waits until a specified local or Plan-zone time.

The selected type then opens a validated details dialog. Locator waits require
a non-empty Role, CSS selector, XPath selector, or Label; Delay waits require a
bounded delay; Locator and Page-state waits may set an independent timeout.
Cancel leaves the list unchanged, and only Add adds the new card. Selecting an existing wait card opens its dedicated Wait
page. This keeps the editable details at one route level and keeps the Step
page compact.

Each type has its own editor draft, creation dialog, and detail page. The
schema package exports individual authored Wait types from its
`src/waits` folder. The route coordinator selects the matching page. These
TypeScript types do not validate imported data. Each Locator Wait has its own
draft, creation dialog, details component, and page, with distinct card
watermarks for Role/Accessible-name, CSS, XPath, and Label. Unsupported
or malformed entries remain in their original list positions as read-only cards showing their data. They can
be reordered or explicitly removed, and other list updates retain them. A
direct route to an unsupported entry offers a read-only view and Return.
Malformed data still needs repair before a valid-only export can succeed.
CSS and XPath Locator Waits can include an optional `innerText` condition.
The creation dialog and Wait page show validation feedback for whitespace-only
conditions; an empty field removes the condition. The Wait card summarizes it.
Changing the selector preserves the condition, and Wait-page edits take effect
only after Apply. Click, Fill, Type, Select option, Assert text, Assert HTML,
and Assert value Steps can also author this condition. Unsupported conditioned targets retain their read-only safeguard.
The editor checks that a CSS selector, XPath selector, or Label is non-empty;
matching an element is an execution concern. Each Wait keeps its selected
locator type, and page edits remain local until Apply. The owner reported all
requested tests passed for the separate Locator Wait refactor. The tests do not
by themselves establish a bilingual visual review of the actual dialogs.

## Clock-time Waits

Enter a 24-hour time, with optional seconds. The default uses the machine's
local time and continues immediately if that time has already passed today.
The author can instead wait until the next day, or select the Plan's time zone.
Plan time requires an explicitly configured time zone in the Plan Browser
settings; the form reports a missing setting and prevents applying it. The
Wait page keeps edits local until Apply, including its optional description.
Wait-card watermarks identify the supported types without replacing their text.
The existing runner chooses the earlier repeated time and moves a skipped time
forward by the transition gap. Configurable transition handling is deferred to
[TE-023](../../../../Planning/Backlog/technical-enablers/te-023-clock-time-transition-options.md).

## Wait-route context

A Wait route is nested below the selected Step route. Its breadcrumb adds a
non-link Before or After item between the Step and the indexed wait, so the
author knows where the wait executes. The Wait page keeps field edits local
until Apply, including its optional description, and offers Return to go back
to its Step. The Step and Case pages similarly provide Return actions to their
immediate parent pages.

## Timeout boundary

Locator and Page-state waits may set an independent timeout. That timeout
bounds the wait itself; it is not part of the plan, case, and step timeout
inheritance hierarchy.

A Delay wait does not expose Timeout in the editor. A timeout beside a fixed
delay only makes the wait fail earlier, while both values have the same
bounded maximum in version 1. The editor preserves an imported version 1
Delay-wait timeout without showing or modifying it. Removing that legacy
contract property requires a deliberate version and compatibility decision,
recorded in [ATR-043](../../../../Planning/Backlog/epics/E01-plan-definition/stories/ATR-043.md).

## Try it

1. Open a Navigate, Click, Type, Fill, Select option, or assertion Step and
   choose Waits.
2. Add one Before Locator wait and one After Delay wait; verify incomplete
   fields show feedback and Cancel does not add a card.
3. Follow each saved card to its Wait page, edit the visible fields, select
   Apply, and use Return.
4. Promote and demote one list item; confirm the cards move to their new
   positions without changing the other list.
5. Start to remove either wait, confirm Cancel leaves it in place, then confirm
   Remove deletes only the selected wait.
6. Import a valid version 1 Delay wait containing a timeout and confirm the
   editor retains it without presenting a Timeout control.
7. Import a Label Locator wait next to a Delay wait. Edit its label, reorder
   the waits, and check recovery and export. Add a CSS or XPath Locator wait
   with an inner-text condition and edit its selector and condition. Confirm
   whitespace-only input blocks Apply, and verify the card and exported Wait.
8. Add a Clock time Wait. Check its defaults, change the time and past-time
   behaviour, apply it, and check recovery and export. With no Plan time zone
   configured, confirm selecting Plan time shows feedback and prevents Apply.

## Check your understanding

1. Why are Wait cards read-only summaries on a Step page instead of nested
   editable forms?
2. What does the unlinked Before or After breadcrumb item communicate?
3. Why does a Delay wait omit an authorable Timeout while Locator and Page-state
   waits retain one?
4. Why is Wait removal confirmed instead of changing the list immediately?
5. What happens when the selected clock time has passed, and where does a
   Plan-zone Wait obtain its time zone?

[Previous: Step View/Edit summaries](34-step-view-edit-summaries.md) · [Course outline](../README.md) · [Skill check](../quiz.md)
