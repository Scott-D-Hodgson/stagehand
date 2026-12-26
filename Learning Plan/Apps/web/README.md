# Course: Understanding `@stagehand/web`

This course explains the foundation of the local-first Stagehand web editor. The [application README](../../../apps/web/README.md) is the operational reference for its commands; [M8](../../../Planning/Work%20Plan/M8-editor-foundation-and-document-state.md) defines the foundation, [M9](../../../Planning/Work%20Plan/M9-basic-plan-and-case-authoring.md) defines the initial authoring scope, and [M10](../../../Planning/Work%20Plan/M10-local-import-and-export.md) defines the portable-file workflow.

## In this course you will learn

- How the Vite, Vue, and TypeScript workspace starts and builds the editor.
- Why browser code consumes the public `@stagehand/plan-schema` entry point.
- How container port forwarding supports a local visual check.
- How Vitest protects small editor-state boundaries before UI workflows grow.
- How display preferences stay separate from a Stagehand plan and recovery draft.
- How feature-visibility preferences simplify the editor without changing plan data.
- How a Case can configure per-attempt notifications using an environment-variable name without storing the webhook key.
- How named shared-step groups and their required descriptions are created, edited, validated, and retained in the plan.
- How per-locale JSON resources and i18next pluralization keep shell wording maintainable.
- Why the first plan field preserves raw input and how the editor components divide responsibility.
- How a versioned IndexedDB recovery record stays behind a small storage interface.
- How a recovery gate prevents a bundled sample from silently replacing local work.
- How a pure browser-safe ZIP codec preserves a validated plan and its case paths
  before file-picker and download UI is introduced.
- How validated ZIP selection keeps an imported candidate separate from active
  editor state until the author confirms replacement.
- How valid-only export separates portable-bundle preparation, filename
  confirmation, browser download, and local recovery state.
- How a representative ZIP round trip verifies the boundaries between import,
  editing, export, recovery, conflicts, and browser feedback.
- How feature-owned components, modules, and shared services separate editor
  responsibilities without changing the document ownership boundary.
- How a temporary Edit/View mode separates authoring controls from focused
  inspection of the current plan, cases, and steps.
- How plan browser defaults and case browser overrides preserve the shared
  run-wide versus case-specific boundary.
- How dedicated Step pages own their action-specific details while
  `StepReferences` coordinates ordered data and dialogs for Case cards.
- How plan accessibility defaults, rule tags, and optional case overrides
  distinguish scan enablement from violation outcome policy.
- How plan, case, and step timeouts form an explicit override hierarchy while
  preserving Stagehand's 30,000 ms fallback.
- How contextual breadcrumbs expose supported plan locales and destructive
  locale removal requires explicit confirmation.
- Why View mode preserves the selected tab while replacing authoring controls
  with read-only summaries.
- How the editor's separate Cloudflare Pages project builds the workspace from
  the repository root, provides isolated pull-request previews, and reaches
  the public `app.getstagehand.ca` hostname without becoming a hosted service.
- How route-specific Plan, Case, and Step authoring contexts reduce nested-card
  density on small screens without changing the local-first document boundary.
- How supported Steps use separate Before and After wait-card lists, a typed
  chooser, and dedicated Wait routes without nesting more editable cards.
- Why removing a Wait uses an explicit confirmation before changing a Before or
  After list.
- Why Locator and Page-state waits retain independent timeouts while the editor
  preserves, but does not author, the redundant version 1 Delay-wait timeout.
- How assertion pages expose Hard and Soft execution behaviour while omitting
  the default hard setting from portable data.
- How shared interaction scrolling defaults stay absent from portable data until
  an author explicitly disables them.
- How a shared icon-only control retains an accessible localized action name
  while a Font Awesome kit provides compact visual affordances.
- How local mini-forms, explicit Apply actions, validation feedback, and
  navigation gates prevent partial editor changes from being autosaved.
- How the Case form and checkpoint cards author retry behaviour while
  preserving the distinction between Case and shared-group authoring.
- How schema-optional Plan and Case names stay separate from IDs through Apply,
  recovery, and portable bundles.
- How Plan and Case descriptions survive recovery and portable bundles; both
  editor forms require a name and description on Apply even though the schemas
  accept existing documents without them.
- How Plan and Case accordions separate settings and summary cards, and how
  their independently expandable sections retain local editing context.
- How required Step descriptions use dedicated local forms, discard prompts, cloning,
  recovery, and portable bundles, including shared-group checkpoints.
- How authored Click, Fill, Navigate, Select option, and Type Steps, incomplete editor drafts, dialog forms,
  and resolved runner Steps differ, and how their components exchange them.
- How Assert Value's optional associated-label check keeps its own localized
  expectation while remaining an always-soft assertion.
- How representative editor configuration survives recovery and portable ZIP
  export/import without sharing mutable snapshots.
- How M8 established the editor foundation and how M9 grows controlled case and step authoring.
- How the first M12.1 variable forms preserve typed plan-level defaults while
  keeping protected values out of browser storage.
  - How Date authoring, locale-format previews, recovery, and portable ZIP
    round trips preserve Date definitions and references.
- How Navigate, Type, Fill, Select option, Assert Text, Assert HTML, and Assert Value Steps select a Plan variable, preview its locale-aware value,
  and appear in the variable's matching-Step list.
- How Variable pages validate descriptions and organise matching Steps and
  Cases, including shared-Step references and narrower variable scopes.

## Do I need this course?

- [ ] I am changing the web editor entry point, scripts, or dependencies.
- [ ] I need to add or review browser-safe use of a shared Stagehand package.
- [ ] I am adding editor state, validation feedback, or its unit tests.
- [ ] I need to distinguish the implemented foundation from planned editor behaviour.

## Current boundary

The M16 authoring slices add the retry count to the Case form and
checkpoint cards to both the Case and shared-group step choosers. The cards
open a creation dialog requiring a description and link to a Step page for editing.

M8, M9, M10, and M11 are complete. The application has a Vite/Vue/TypeScript foundation, Bootstrap-styled shell, public shared-schema validation, focused Vitest checks, Light/Dark/System and interface-language preferences, Canadian English/French resources, IndexedDB recovery, explicit two-tab conflict resolution, editable case-reference paths, in-memory version 1 case documents, New plan creation, validated Navigate, Click, Type, Fill, Select option, Assert text, Assert HTML, and Assert value Step forms, animated adjacent reordering, and concise shared-validation feedback on affected Steps and Cases. M10 supplies a pure browser-safe ZIP codec, browser ZIP selection with blocking validation and replacement confirmation, valid-only browser download after filename confirmation, and clean representative round-trip evidence. M11 adds a maintained locale catalogue, localized assertion and associated-label values, supported browser and accessibility settings, timeout inheritance, Hard/Soft assertion behaviour, scrolling controls, recovery-aware Home/Plan/Case/Step/Wait routes, responsive summary grids, and ordered Before/After waits. Plan, Case, Step, and Wait panels retain edits locally until a valid explicit Apply action; Step and Wait routes gate valid unapplied changes before navigation, and an application-shell Bootstrap toast confirms applied Step or Wait changes. Wait and locale removal require explicit confirmation. The completed code-organization refactor groups Vue components by their owning feature, keeps shared document behaviour in `src/services/`, and bounds feature capabilities in `src/modules/`. M12.1 is in progress: the editor authors plan-level Text, Number, Boolean, environment-variable-name, and Date definitions, plus localized values or formats on dedicated Variable pages. Navigate, Type, Fill, Select option, and the default Assert Text, Assert HTML, Assert Value, and associated-label expectations can reference a Plan variable; assertion cards preview their locale-aware expected value; Navigate restricts references to Text and environment variables and stores its HTTP/HTTPS protocol separately; Variable pages link matching Case Steps. Step cloning requires confirmation and appends an independent complete copy. Matching references are protected during Plan-variable rename and removal, with conservative handling of narrower definitions. Assertion variable defaults use the locales of their variables. Feature visibility preferences simplify the editor without changing saved plan settings, and warnings expose hidden features in use. The editor can create named shared-step groups, author their steps, and reference them from Cases. Data-set authoring, further Step forms, and running plans from the editor remain deferred; the separate CLI can execute supported plans.

The Git-connected `stagehand-editor` Cloudflare Pages project now provides a
verified `main` production build, pull-request previews, and the
`app.getstagehand.ca` custom domain. It does not make the editor hosted or
offline after load.

The current M11 integration evidence confirms representative browser,
accessibility, timeout, wait, scrolling, locale, and associated-label settings
survive IndexedDB recovery and portable ZIP export/import. A readable recovery
record is now explicitly confirmed before it becomes active; restoration keeps
the deepest valid route and otherwise falls back through Step, Case, and Plan.

## Lessons

1. [Application foundation](Lessons/01-application-foundation.md)
2. [Browser-safe shared contracts](Lessons/02-browser-safe-contracts.md)
3. [Development-container visual checks](Lessons/03-container-visual-checks.md)
4. [Focused editor tests](Lessons/04-focused-editor-tests.md)
5. [Document-state delivery path](Lessons/05-document-state-path.md)
6. [Recovery-storage foundation](Lessons/06-recovery-storage-foundation.md)
7. [Recovery gate](Lessons/07-recovery-gate.md)
8. [Case-reference authoring](Lessons/08-case-reference-authoring.md)
9. [Click-step authoring and modal lifecycle](Lessons/09-click-step-authoring.md)
10. [Type-step authoring](Lessons/10-type-step-authoring.md)
11. [Fill-step authoring and field reuse](Lessons/11-fill-step-authoring.md)
12. [Select-option authoring](Lessons/12-select-option-authoring.md)
13. [Assert-text authoring](Lessons/13-assert-text-authoring.md)
14. [Assert-HTML authoring](Lessons/14-assert-html-authoring.md)
15. [Assert-value authoring](Lessons/15-assert-value-authoring.md)
16. [Step reordering](Lessons/16-step-reordering.md)
17. [Case-reference workspaces](Lessons/17-case-reference-workspaces.md)
18. [Selected-step validation](Lessons/18-selected-step-validation.md)
19. [Localized Assert-text expectations](Lessons/19-localized-assert-text.md)
20. [Localized Assert-HTML expectations](Lessons/20-localized-assert-html.md)
21. [Localized Assert-value expectations](Lessons/21-localized-assert-value.md)
22. [M9 integration review](Lessons/22-m9-integration-review.md)
23. [Portable bundle codec](Lessons/23-portable-bundle-codec.md)
24. [Validated bundle import](Lessons/24-validated-bundle-import.md)
25. [Valid-only bundle export](Lessons/25-valid-only-bundle-export.md)
26. [Component boundaries and inspection mode](Lessons/26-component-boundaries-and-inspection-mode.md)
27. [M10 round-trip integration review](Lessons/27-m10-round-trip-integration-review.md)
28. [Browser configuration and step-card ownership](Lessons/28-browser-configuration-and-step-card-ownership.md)
29. [Accessibility configuration baseline](Lessons/29-accessibility-configuration-baseline.md)
30. [Step-timeout inheritance and View summaries](Lessons/30-step-timeout-inheritance-and-view-summaries.md)
31. [Cloudflare Pages editor deployment](Lessons/31-cloudflare-pages-editor-deployment.md)
32. [Route-oriented authoring presentation](Lessons/32-route-oriented-authoring-presentation.md)
33. [Accessible icon controls](Lessons/33-accessible-icon-controls.md)
34. [Step View/Edit summaries](Lessons/34-step-view-edit-summaries.md)
35. [Step-wait authoring and wait routes](Lessons/35-interaction-wait-authoring.md)
36. [Assertion behaviour](Lessons/36-assertion-behaviour.md)
37. [Interaction scrolling overrides](Lessons/37-interaction-scrolling-overrides.md)
38. [Applied forms and navigation gates](Lessons/38-applied-forms-and-navigation-gates.md)
39. [Associated-label assertions](Lessons/39-associated-label-assertions.md)
40. [M11 configuration round trips](Lessons/40-m11-configuration-round-trips.md)
41. [Web editor source organization](Lessons/41-web-editor-source-organization.md)
42. [Plan-level variable foundations](Lessons/42-plan-level-variable-foundations.md)
43. [Feature visibility and preserved settings](Lessons/43-feature-visibility.md)
44. [Shared-step groups](Lessons/44-shared-step-groups.md)
45. [Case retries and checkpoints](Lessons/45-case-retries-and-checkpoints.md)
46. [Plan and Case names](Lessons/46-plan-and-case-names.md)
47. [Step descriptions](Lessons/47-step-descriptions.md)
48. [Step model boundaries](Lessons/48-fill-step-model-boundaries.md)

Finish with the [course skill check](quiz.md).
