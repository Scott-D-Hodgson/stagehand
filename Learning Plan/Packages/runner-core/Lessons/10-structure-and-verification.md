# Lesson 10: Package structure and verification

> “How can a reviewer find the right runner-core code and judge what its tests prove?” — Tess “Test Tracker” Turner, Developer

[← Previous: accessibility evidence](09-accessibility-evidence.md) · [Course outline](../README.md) · [Next: public API anatomy →](11-public-api.md)


The public [`src/index.ts`](../../../../packages/runner-core/src/index.ts) re-exports the supported API. Internals are grouped by responsibility: `browser/`, `actions/`, `steps/`, `accessibility/`, `execution/`, and `outcomes/`. The `execution/` folder holds whole-run coordination, timing, cancellation, cleanup, and result adaptation. The browser-free `outcomes/` folder decides case and run status. Tests mirror the runtime layout: `test/accessibility/`, `test/browser/`, `test/page/`, `test/steps/`, and `test/execution/`. Consumers import `@stagehand/runner-core`, not internal paths.

Run `npm test --workspace @stagehand/runner-core`. The owner reports that current development-container test execution passed. These tests use browser and axe doubles, so they verify orchestration, mapping, error handling, and cleanup logic without proving successful real Chromium/axe behaviour.

The [CLI browser check](../../../Apps/cli/Lessons/06-tests-and-chromium.md)
also exercises runner retries in real Chromium against a local synthetic page.
The test deliberately closes a page to check replacement; it does not simulate
a Chromium process crash. Comprehensive real-browser axe assessment remains
outstanding. Historical runs and owner-reported CI evidence must remain labelled
as historical or owner-reported.

```mermaid
flowchart LR
    A[Consumer import] --> I[src/index.ts public API]
    I --> B[browser modules]
    I --> S[steps, actions, assertions]
    I --> X[accessibility modules]
    I --> E[execution coordination]
    I --> U[outcome policy]
    E --> B
    E --> U
    T[Mocked tests] --> O[Orchestration evidence]
    L[Local Chromium fixture] --> C[Retry and page-closure evidence]
    R[Future accessibility checks] -. needed for .-> AX[Broader axe evidence]
```

The upper row shows how consumers reach supported APIs. The lower row separates
double-based tests, the limited local Chromium retry check, and broader axe
evidence that remains outstanding.

## Try it

Choose one failure test. State exactly what it proves and one browser behaviour it cannot prove.

## You are ready when

- You can locate each responsibility without importing an internal subpath.
- You can distinguish mocked verification, CI evidence, and real-browser evidence.

[← Previous: accessibility evidence](09-accessibility-evidence.md) · [Course outline](../README.md) · [Next: public API anatomy →](11-public-api.md)
