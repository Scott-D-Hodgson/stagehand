# Lesson 39: Associated-label assertions

[Previous: Applied forms and navigation gates](38-applied-forms-and-navigation-gates.md) · [Course outline](../README.md) · [Skill check](../quiz.md)

## Goal

Understand how an Assert Value Step optionally checks its associated label
without changing the assertion's primary value check.

## Always-soft optional check

The associated-label check is opt-in. When enabled, its required default can
be literal text or a Plan-variable reference. A literal can have localized
overrides; a variable uses its own localized values. It is always soft: a missing,
ambiguous, mismatched, or timed-out label is recorded without turning the
primary Assert Value result into a hard failure.

The editor keeps the label expectation separate from the primary expected value
and its locale list. Changing an existing locale in either list replaces the
original locale key, rather than adding a duplicate override. Switching the
label default to a variable hides the label's literal locale controls and,
on Apply, removes those literal overrides from the Step. The variable's own
localized value then supplies the label expectation. Disabling and applying
removes `associatedLabel` from the portable Step data.

## Try it

1. Open an Assert Value Step and select **Associated label**.
2. Enable the check, enter a default expected label, and select **Apply**.
3. Add a localized label override, then edit it to a different locale.
4. Select a localized Plan variable and apply it. Confirm the old literal
   overrides are removed and the variable supplies the localized value.
5. Disable the check and apply the change.

## Check your understanding

1. Why is the label expectation separate from the primary expected value?
2. Why does disabling the option remove rather than empty the property?
3. Why does a label failure remain soft?
4. What happens to literal label overrides when a variable is applied?

[Previous: Applied forms and navigation gates](38-applied-forms-and-navigation-gates.md) · [Course outline](../README.md) · [Skill check](../quiz.md)
