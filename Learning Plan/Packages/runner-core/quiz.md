# `runner-core` course skill check

1. Why can cases override viewport but not headless mode?
2. What happens when a locator matches two elements?
3. Where do `before` and `after` waits run around a supported action or assertion, and what happens after a soft assertion failure?
4. How do `type` and `fill` differ?
5. Can one `assertValue` step return two soft failures?
6. What additional location information is retained when an expanded shared step fails?
7. Why does a later missing variable or an unknown selected data set prevent an earlier case step from running through `executeCase`?
8. Does `completed` accessibility scanning mean the page passed?
9. What is the difference between mapping and collecting accessibility findings?
10. Do passing mocked-browser tests prove actual Chromium/axe assessment behaviour?
11. How does `executeCase` receive a protected environment value, and which evidence does it redact for that call?
12. What does `prepareRunForExecution` do, and what deliberately does it not do?
13. Practical task: trace a click step with after-waits and enabled scanning from dispatch to the next step.
14. Which public function coordinates selected cases, and which one turns its outcome into an in-memory result document?
15. What does a step result record, and what happens to steps after a hard failure?
16. How do plan execution and direct Case execution differ for retry policies?
17. What does the private retry-state helper decide, and does it execute a retry?
18. How does plan preparation choose Today for Date variables, and what happens across retries?
19. What happens when a configured attempt notification cannot be delivered?

## Answer key

1. Viewport belongs to an isolated context; headless mode is chosen when the shared browser process launches.
2. Resolution fails immediately because Stagehand requires one unique target.
3. Before waits finish first, then the action or assertion runs, then After waits finish. A soft assertion records its diagnostic and still runs its After waits; a hard failure stops before them.
4. `type` enters characters sequentially; `fill` sets the field value directly.
5. Yes: a soft value mismatch and an associated-label failure can share one step index.
6. `StepExecutionError` retains the case ID, zero-based expanded-step index, action, original cause, calling case-step index, shared-group ID, and inner-step index. Soft assertion failures retain the same shared-step location information.
7. The complete detached case is prepared before any step is dispatched.
8. No. It only means axe analysis resolved; violations and incomplete observations may remain.
9. Mapping transforms one trusted raw result without state; collection accumulates mapped findings for a caller-owned case history.
10. No. The suite uses doubles; successful real-browser assessments remain deferred.
11. The caller supplies an environment map; `executeCase` does not read `process.env`. It redacts returned soft failures and retained automatic accessibility findings and scan history. A direct scan can redact when its caller explicitly supplies protected values.
12. It prepares a caller-supplied list of cases using fixed inputs and returns detached prepared steps. It does not launch a browser, execute a step, read `process.env`, or provide full plan orchestration.
13. A strong answer traces before waits, click, after waits, awaited scan/mapping/collection, and only then the next step, including failure points.
14. `executePlanRun` coordinates the cases; `createResultDocument` turns the outcome into a checked in-memory result document.
15. It records each started step's zero-based expanded index, outcome, and duration, including waits and automatic accessibility assessment. Earlier soft failures and the stopping hard failure remain; unstarted steps are absent. Source-level shared-step identity is not yet serialized.
16. Plan execution retries in an open session or replaces a closed or disconnected session; the direct Case-session API still rejects retry policies and checkpoints.
17. It spends a Case-wide retry and selects the next starting position. The plan execution loop uses it; the helper itself does not manage a browser session.
18. It captures the runner machine's local date once, unless the caller supplies `today`. Cases are prepared using that date and retries reuse the prepared steps.
19. Plan execution records a safe notification warning. The Case outcome and retry decisions remain based on the test, not notification delivery.
