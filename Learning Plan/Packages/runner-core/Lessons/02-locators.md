# Lesson 2: Locators

> “How does runner-core turn a Stagehand locator into exactly one browser target?” — Larry “Locator Lookout” Lewis, Developer

[← Previous: browser lifecycle](01-browser-lifecycle.md) · [Course outline](../README.md) · [Next: waits →](03-waits.md)


The current locator forms are role, label, CSS, and XPath. Role and label names match exactly. `resolveUniqueLocator` waits for one match, fails immediately on multiple matches, and retries a missing target up to three attempts when the timeout allows.

CSS and XPath locators can add a non-blank `innerText` condition. A registered
browser selector compares the element's actual `innerText`, collapsing
whitespace and trimming both sides before an exact, case-sensitive comparison.
The runner intersects that condition with the original selector before it
checks uniqueness. Locator Waits use the same target logic. The real-browser
check covers whitespace, hidden text, case, and ambiguous matches; the owner
reported all requested tests passed. The editor can author conditioned Locator
Waits and Click, Fill, Type, Select option, Assert text, Assert HTML, and Assert
value Steps. Unsupported conditioned targets retain their read-only
safeguard. HTML matching is out of scope.

A locator is an address, not an action. Finding exactly one door does not mean Stagehand has opened it yet. Actions reuse locator resolution and then spend the remaining shared timeout on browser actionability or reading.

## Try it

Follow [`locators.ts`](../../../../packages/runner-core/src/locators.ts) and its tests. Compare the missing, unique, and ambiguous outcomes.

## You are ready when

- You can explain exact matching and ambiguity failure.
- You know how retry gaps fit inside the total timeout.

[← Previous: browser lifecycle](01-browser-lifecycle.md) · [Course outline](../README.md) · [Next: waits →](03-waits.md)
