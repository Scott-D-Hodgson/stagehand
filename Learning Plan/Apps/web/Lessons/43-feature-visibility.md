# Lesson 43: Feature visibility and preserved settings

> “How can an author hide advanced controls without changing what a plan does?” — Fiona “Feature Guide” Fortin, Developer

[Previous: Plan-level variables](42-plan-level-variable-foundations.md) · [Course outline](../README.md) · [Next: Shared-step groups](44-shared-step-groups.md)

Editor features are interface preferences, not plan settings. The header lets the author reveal Locale, Variables, Browser, Overrides, Accessibility, Shared Steps, and Notifications controls as needed. The simpler interface is the default; choices are saved in browser local storage and remain separate from recovery and exported plans.

Hiding a feature does not remove its existing settings. A saved plan locale still controls execution even when locale controls are hidden. A hidden variable preview uses the current plan locale and applicable variable scopes; an environment-backed value is supplied by the runner and cannot be known by the browser.

The Plan form remains available when Locale, Browser, Overrides, and Accessibility are off. Its name and description are required on Apply; the shared schema still permits plans without them. Cases remains available, while feature switches control the corresponding optional accordion sections. Warning icons identify hidden settings that still affect the plan, cases, or displayed step values. Hover over an icon to see the affected features. A single-feature warning offers to enable that feature. A combined warning opens the Features dialog with a reason and switch for each affected feature; those switches take effect when the dialog closes. These choices change the editor preference, not the plan.

The preference service stores the switches separately from recovery and exported plan data. If browser storage is unavailable, the current session can still use the choices, but cannot rely on them being remembered. Browser tests exercise the warning flows with a modal test double; check the actual Bootstrap dialogs and tooltip presentation manually as well.

## Try it

Import a synthetic plan that uses a non-default locale and a variable. Hide both features and compare the displayed effective value with the saved settings. On a card with multiple hidden features, inspect its tooltip and enable one feature in the combined dialog. Close the dialog, verify that the other feature remains hidden, and confirm that the plan is unchanged. Reload and confirm your feature preferences persist. Repeat in Canadian French and check a narrow screen.

## You are ready when

- You can distinguish an interface preference from a plan setting.
- You can explain why hiding a feature must not change execution or expose an environment secret.
- You can explain how single and combined warnings expose hidden features without changing the plan.

[Previous: Plan-level variables](42-plan-level-variable-foundations.md) · [Course outline](../README.md) · [Next: Shared-step groups](44-shared-step-groups.md)
