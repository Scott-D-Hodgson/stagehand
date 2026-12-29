# Stagehand web editor

Shared-step group creation requires a description. The group page applies
description edits separately and presents its Steps in an accordion. The Plan
page marks groups with missing descriptions and counts those needing attention;
recover an older draft to add the required descriptions before exporting it.

Plans and Cases can have optional human-readable names. Their headings,
breadcrumbs, and Case cards display the name when present and fall back to the
ID. The Plan page places its name, description, and visible locale below the
heading and applies them together. The editor requires a non-blank name and
description when applying this form; the Plan schema still permits older
documents without them. On the Case page, ID, name, description, and retry
count appear below the heading and are applied together. The editor requires
non-blank ID, name, and description when applying this form; the Case schema
still permits older documents without a name or description. Names and descriptions remain part
of recovery and portable bundles. Step descriptions are required at creation and
edited above the Step accordion, including shared Steps and retry checkpoints.
Older plans missing them must be updated before validation or export. Wait descriptions
are edited on their respective Wait pages and applied with the other Wait fields.

The Assert HTML, Assert text, Assert value, Click, Fill, Navigate, Select option, and Type Steps use shared authored Step types for
successful dialog saves. Their cards and pages accept corresponding drafts so
incomplete recovered values are not mistaken for validated data. The pages
send replacement drafts to the parent, which retains the existing Apply and
recovery boundary. The Fill, Navigate, Select option, and Type pages continue
to use shared interaction controls.
Click, Fill, Type, Select option, Assert text, Assert HTML, and Assert value Step targets support Role/Accessible-name, CSS,
XPath, and Label locators
in the dialog and Step page. Page edits remain local until Apply, and Case cards
summarize the selected locator. Other Step target forms keep their existing
locator support.
Retry checkpoints also use an authored type and a recoverable editor draft;
their dedicated page keeps description edits behind Apply.
Shared Steps references likewise use an authored type and editor draft across
their selection dialog, card, and page; editing the selected group preserves the
reference's description.
The editor's Wait drafts, creation dialogs, and detail pages are separated by
Wait type. The route coordinator and shared controls handle common behaviour.
The Wait chooser offers separate Role, CSS, XPath, and Label Locator Waits.
Each opens a form for its selected locator; its Wait page retains that type. A CSS selector, XPath selector, or Label must be
non-empty; the editor does not establish that it matches an element. The
selected Wait type stays fixed on its page; edits remain local until Apply.
Each has its own draft, dialog, details component, and page. Their cards use
distinct watermark icons. Unsupported Wait entries
remain visible as read-only cards and retain their
original data and list positions through ordinary list updates. Authors can
reorder them or explicitly confirm removal.
CSS and XPath Locator Waits can include an optional `innerText` condition. The
creation dialog and Wait page validate non-empty conditions, and Wait cards
show them. An empty field removes the condition; whitespace alone is invalid.
Wait-page edits remain local until Apply. Changing the selector preserves the
condition; the Wait type remains fixed. Click, Fill,
Type, Select option, Assert text, Assert HTML, and Assert value Steps also support
this condition in their creation and edit dialogs and Step pages, with validation
and Case-card summaries. Page edits remain local until Apply. Unsupported conditioned targets retain their read-only safeguard.

The Case form supports a validated count of additional retries, with zero as
the default. Apply saves the Case ID, name, description, and retry count together;
invalid fields show feedback on blur and disable Apply. A dirty form asks before
navigation. Case steps can include retry checkpoint cards with promote,
demote, clone, and confirmed removal actions. A checkpoint's creation dialog and
Step page require a description. The same checkpoint chooser and card controls are
available within shared-step groups.

This workspace contains the local-first Stagehand Vue editor. [M8](../../Planning/Work%20Plan/M8-editor-foundation-and-document-state.md) established the Vite, Vue, TypeScript, localization, recovery, and conflict-handling foundation. [M9](../../Planning/Work%20Plan/M9-basic-plan-and-case-authoring.md) added controlled plan and case authoring: editable case references and documents, Navigate, Click, Type, Fill, Select option, Assert text, Assert HTML, and Assert value steps, initial expandable case-reference workspaces, and adjacent reordering. [M10](../../Planning/Work%20Plan/M10-local-import-and-export.md) completed the browser-safe portable ZIP codec, validated protected import, valid-only browser download, and the representative round-trip walkthrough. [M11](../../Planning/Work%20Plan/M11-configuration-and-localized-assertions.md) completed localized assertion values, supported plan/case browser configuration, plan/case/step timeout inheritance, generalized Before/After waits, local applied forms, and the route-oriented presentation. Further shared-step work and data-set authoring remain open in [M12](../../Planning/Work%20Plan/M12-variables-data-sets-and-shared-steps.md); the separate CLI can already execute supported plans.

## Commands

Run these commands from the repository root:

- `npm run dev --workspace @stagehand/web` starts the Vite development server.
- In a development container, append `-- --host 0.0.0.0`, forward port 5173,
  and use the forwarded browser URL for a visual check.
- The Vite server uses polling so edits made through the shared development
  workspace trigger a reliable live reload in the container.
- `npm run type-check --workspace @stagehand/web` checks the Vue and TypeScript source.
- `npm test --workspace @stagehand/web` runs the editor unit tests once.
- `npm run test:watch --workspace @stagehand/web` starts Vitest in watch mode.
- `npm run build --workspace @stagehand/web` builds `@stagehand/plan-schema`,
  type-checks the editor, and creates the production bundle in `dist/`.
- `npm run test:browser --workspace @stagehand/web` runs editor browser checks
  after Playwright Chromium has been installed. They use Bootstrap test doubles
  and do not verify the external Bootstrap CDN.
- `npm run preview --workspace @stagehand/web` serves an existing production
  bundle for local inspection.

## Cloudflare Pages deployment

The Git-connected `stagehand-editor` Cloudflare Pages project deploys `main`
to `https://stagehand-editor.pages.dev/`. It builds from the repository root
with:

```bash
npm ci && npm run build --workspace @stagehand/web
```

Its output directory is `apps/web/dist`. Set `NODE_VERSION=26.12.1` and
`SKIP_DEPENDENCY_INSTALL=true` in both the Production and Preview
environments, so Cloudflare uses the repository's Node.js version and the
explicit `npm ci` command is the only dependency installation. Its build-watch
includes are `apps/web/*`, `packages/plan-schema/*`, `package.json`,
`package-lock.json`, and `tsconfig.base.json`.

Pull requests from this repository receive a separate preview deployment
without changing production. The first verified editor preview was
`https://caa9ba7c.stagehand-editor.pages.dev/` and used Node.js `26.12.1`.
The editor custom domain is `https://app.getstagehand.ca/`. The owner has
verified its HTTPS static loading and browser-local recovery behaviour, plus
the availability of a previous production deployment to roll back or promote.
The editor's offline-after-load verification remains later work. Do not add
Cloudflare API tokens, registrar credentials, or other deployment secrets to
this repository.

## Current foundation

- The header's **Features** control lets an author show or hide Locale,
  Variables, Browser, Overrides, Accessibility, and Shared Steps controls. New preferences
  default to the simpler interface and are stored in browser local storage
  separately from plan data. Hiding a feature does not remove or change saved
  settings. A saved plan locale remains in effect, and hidden variable values
  use the applicable locale and scopes. Environment-backed values are only
  known at execution. When all four plan-setting features are hidden, the
  Plan settings section is omitted. Warning icons identify hidden settings in
  use; their hover text names the features. A single warning opens a feature
  prompt, while a combined warning lists the reasons and individual switches.
  Choices in the combined warning take effect when its dialog closes.

- The Plan page can create named shared-step groups and open their pages when
  Shared Steps is enabled. Creation requires a non-blank group description;
  its page applies name and description edits together and presents Steps in
  an accordion. A
  separate Matching cases section counts and links to each referenced Case
  once, even when it calls the group multiple times. The
  Plan page counts and highlights groups with missing descriptions. Authors can
  add, edit, clone, remove, and reorder
  supported steps within a group, including their waits. Groups cannot call
  other groups. Case authors can select an existing group as a step and change
  that selection and preview the group's step cards read-only using the calling
  Case's variable context. The reference card lists the group's Step names,
  or displays “No steps” for an empty group. The Case stores a reference rather
  than a copy.
  Missing references are identified on the Case card and can be corrected on
  the reference step. Renaming a group updates its Case references together;
  removal is blocked while references remain and otherwise requires confirmation.
  A rename moves the group description with its ID, and removal removes it.
  On a Case page in Edit mode, Bulk Selection lets the author select any Step
  cards for confirmed bulk deletion or conversion into a shared group. Click a
  card or use its accessible checkbox to toggle it; the header indicates its
  selection state. Conversion needs consecutive Steps; its warning-coloured
  action opens a dialog explaining incompatible selections without clearing
  them. The conversion form asks for the shared group name and
  description and the Case Step name and description; the group name becomes
  its identifier.
  Nested shared-group references and Steps with their own variable definitions
  cannot be converted. Conversion preserves selected Step data and applies the
  group and reference as one bundle update. Deletion leaves shared group
  definitions unchanged. Both operations reject a selection that changes before
  confirmation.
- Case and Shared Steps cards on the Plan page use a size-responsive mixed
  watermark of their Step action icons. Empty lists use the Font Awesome empty-set icon. The
  watermark is decorative and does not replace the cards' accessible text.
  Case cards show the Case name and description, followed by its Step names;
  shared-step references include their group's Step names in a nested list.
  Clicking a card opens its Case, while footer actions reorder or remove its
  reference. The Case page applies reference-path edits together with the
  other default fields; the creation dialog remains available for new Cases.

- Vue 3.5.44, Vite 8.3.6, and TypeScript 6.0.3 are pinned exactly.
- The initial shell imports `validatePlan` through the public
  `@stagehand/plan-schema` entry point.
- Bootstrap 5.3.8 CSS and its bundle are loaded from a CDN. Vue owns editor
  state while Bootstrap owns the demonstrated modal mechanics. This keeps the
  initial presentation lightweight, but a cold offline start is not yet
  supported; M14 owns the offline styling follow-through.
- The Font Awesome kit browser script supplies the current icon set. Its
  `IconOnlyButton.vue` wrapper uses the icon as decoration, preserves the
  localized action name in visually hidden text. Keep an action's accessible
  text even when its button has no visible text. This kit, like the Bootstrap
  CDN dependency, is not available on a cold offline start.
- Vitest 5.1.0 is the selected unit-test runner. Focused tests cover shared
  plan/case validation, affected-step mapping, portable ZIP codec behaviour,
  and browser-selected archive-read failures.
- The Theme selector defaults to the browser light/dark preference. An explicit
  Light or Dark selection is stored under `stagehand.theme-preference` in local
  storage; System removes that override. This interface preference is separate
  from plan data and draft recovery.
- i18next 26.7.2 and i18next-vue 5.4.0 provide Canadian English (`en-CA`,
  default) and Canadian French (`fr-CA`) shell resources. Each locale has its
  own JSON file in `src/localization/locales/`; the selected language is stored
  under `stagehand.interface-language`, separately from plan and recovery data.
- `App.vue` owns application preferences, the active draft, recovery, and the
  breadcrumb shell. Vue Router provides Home (`/`), Plan (`/plan`), Case
  (`/plan/card/:cardIndex`), Step
  (`/plan/card/:cardIndex/step/:stepIndex`), and Wait
  (`/plan/card/:cardIndex/step/:stepIndex/wait/:position/:waitIndex`) contexts.
  Home offers New and Import. New collects a Plan ID before opening a plan.
  A readable local recovery record instead opens a blocking dated Restore/No
  confirmation; accepted recovery retains the deepest valid route, while a
  declined copy returns to Home.
  `plans/`, `cases/`, `steps/`, and `waits/` divide route-page responsibilities,
  with route pages, details, dialogs, models, and local controls grouped by
  their owning feature. Shared controls live in `components/controls/` and
  recovery controls live with the recovery module. Plan Locale uses the
  maintained JSON catalogue. Breadcrumbs expose a contextual Plan Locale menu
  with `en-CA`, `fr-CA`, and any locale found in localized assertions;
  it is separate from the remembered interface language. An out-of-catalogue
  recovered value remains visible as a disabled current option rather than
  being silently changed.
- `src/modules/recovery/draftRecoveryStorageService.ts` defines the browser-storage boundary and its
  IndexedDB adapter for one versioned recovery record. On startup, a readable
  copy remains pending behind an explicit confirmation and an unreadable copy
  requires explicit discard. Once resolved, autosave writes a plain draft
  snapshot one second after the latest edit and reports saving, saved, or failed
  local status. Conditional IndexedDB writes detect multiple-tab conflicts;
  the affected tab pauses autosave until the author discards local edits or
  explicitly replaces the saved draft.
- The Plan route presents plan settings and responsive Case summary cards. A
  Case route presents that case's settings and responsive Step summary cards.
  Selecting a card navigates to the corresponding Case or Step route; Step
  fields are edited only on their dedicated Step route. Navigate, Click, Type,
  Fill, Select option, Assert text, Assert HTML, and Assert value Steps expose
  separate Before and After read-only Wait-card lists in their chronological
  accordions. The Case page also provides icon-only quick-add controls that
  open individual Step creation dialogs; both Add paths ask for the Locator
  type before creating a locator-based Step. Navigate accepts an HTTP or HTTPS prefix in the URL field and
  moves it to the protocol selector. An empty Case exposes its Steps message
  to assistive technology. Add for waits first selects a CSS, XPath, Role, or Label Locator, Page state, Delay, or Clock time
  wait, then opens a type-specific
  validated dialog; only Add adds its card. Clock time defaults to the machine's
  local time and immediate continuation if the time has passed. Authors can
  instead use the configured Plan time zone or wait until the next day; Plan
  time requires an explicitly configured Plan time zone. Its Wait page applies
  edits explicitly. Wait cards use decorative type-specific icon watermarks.
  A card opens a dedicated Wait route
  for later editing. The breadcrumb records Plan, indexed
  Case, indexed action, and a non-link Before or After context for a Wait, so
  browser Back returns from Wait to Step to Case to Plan. Add and Edit use
  Bootstrap dialogs with a
  filename-safe path suggestion; removal of Cases, Steps, Waits, and locale
  overrides requires a
  Bootstrap confirmation dialog. Adjacent move controls reorder Case and Step cards
  immutably and animate their exchanged positions. The v1 recovery adapter
  migrates earlier plan-only drafts by creating empty case documents for their
  retained references. M10.2 can replace the active bundle from a validated
  browser-selected ZIP only after explicit confirmation. M10.3 validates the
  current bundle before it opens a filename-confirmation dialog and requests a
  browser download.
- A full-width status footer appears only for an open plan and reports
  local-save state separately from whether the current draft has unexported
  changes. It follows long content rather than overlaying it, while the page
  shell keeps it at the viewport bottom when content is short. The browser
  communicates a successful download directly.
- A sticky plan-action toolbar groups New, Import/Export/Validate, and View/Edit.
  Import accepts a ZIP candidate, validates it without changing the active draft,
  then always requests confirmation before replacement. Export accepts only a
  valid bundle, asks for a suggested filename, and then uses the browser download
  API. Rejected import and export candidates present localized static dialogs so
  their feedback cannot be missed. New plan collects a filename-safe ID, starts
  with default `en-CA` and no cases, and confirms replacement of changed work
  before the recovered bundle is replaced.
- Plan Browser authors supported Chromium run defaults: headless mode,
  viewport dimensions, and IANA time zone. Case Browser can explicitly override
  the viewport and time zone, beginning from copied effective plan values;
  removing that override restores inheritance without changing unrelated case
  settings. Headless mode remains run-wide and is therefore not a case option.
- Plan Accessibility authors scan enablement, the failure-on-violation policy,
  and axe rule tags from the shared schema catalogue. Case Accessibility can
  explicitly override those values, starting from copied effective plan
  settings and returning to inheritance when cleared. An explicit empty case
  tag list clears the inherited filter and uses axe defaults.
- Plan Overrides can explicitly override Stagehand's built-in 30,000 ms step
  timeout; Case Overrides can override the effective plan value; and each
  supported action or assertion card can provide the final override. Omitted
  plan and case fields remain absent from portable data while the editor shows
  their effective fallback. Locator and page-state wait-list item timeouts
  remain independent. The version 1 schema still accepts an imported Delay-wait
  timeout, but the editor deliberately does not display or edit that redundant
  field; [ATR-043](../../Planning/Backlog/epics/E01-plan-definition/stories/ATR-043.md)
  records its future contract removal.
- The Plan route also provides an initial M12.1 Variables section. It can
  author plan-level Text, Number, Boolean, and environment-variable-name
  defaults without storing a protected value. These definitions are retained
  in recovery snapshots. Dedicated Variable pages author localized Text,
  Number, and Boolean values; their cards preview a matching Plan locale.
  Variable creation requires a non-blank description. On the Variable page,
  description and default-value edits are applied together after validation;
  leaving with unapplied changes asks for confirmation. Existing definitions
  without descriptions remain valid imports, but must be given a description
  before their default edits can be applied. Locale overrides remain available
  separately when the relevant features are enabled.
  Date variables have a creation dialog and Variable page for a Today or fixed
  base, day offset, format choices, custom formats, and locale-format overrides.
  Their cards preview the value using the editor machine's local date and the
  Plan locale. A Today preview is informational: the CLI uses the runner
  machine's local date at execution, which may differ from the editor preview.
  Draft copying preserves their locale maps and nested Case data independently.
  Valid Date bundles can be imported and exported using the normal validation
  and replacement confirmation; recovery and portable round trips have focused
  automated coverage. The owner reported that Date import and export worked as
  expected; manual review of the real dialogs in both interface languages remains.
  The default form applies changes explicitly and gates unapplied navigation.
  Renaming updates existing matching references in Cases and shared Steps;
  removal is blocked while matching references remain, including matches that
  may resolve to a narrower variable. To avoid changing
  resolution when narrower definitions exist, ambiguous renames are blocked
  and their conflicting locations are shown. Supported Step values, assertion
  defaults and locale overrides, locator fields, and locator waits accept
  `{{name}}` tokens within ordinary strings. Typing `{{` offers an alphabetical
  inline completion; Enter accepts the suggested token. Literal double braces
  use doubled delimiters, such as `{{{{name}}}}`. Step cards resolve each token
  using the effective scope and Plan locale, mark replacements as code, and
  identify the variable and any matching override locale on hover. Environment
  values are redacted in previews and are prohibited in locators and URLs.
  Assertion preparation selects the matching assertion locale before resolving
  its tokens; editing a default does not remove other locale overrides.
  Plan Variable cards show the name, description, locale-aware value, and a
  size-responsive type-icon watermark. They link to the Variable page and keep
  a Remove action in the footer. When matches exist, separate card sections
  list matching Cases, Case Steps, and shared-step groups. Case and shared-group
  matches use the active locale and account for narrower variable definitions;
  the Case Step list is conservative: it can include same-named references that
  resolve to a narrower variable and excludes shared-step definitions. The Variable page presents
  Matching Steps and Matching Cases in independently expandable accordion
  sections. Matching Cases shows distinct linked Case cards that use the Plan
  variable directly or through referenced shared Steps, using the current Plan
  locale and each Case's default data set. Step, default data-set, and Case
  definitions take precedence over the Plan definition. Selecting another
  data set at execution can change which variable is used. This is a preview of
  the current draft; missing Cases or shared groups cannot contribute their
  unavailable Steps, and execution may not reach every listed reference.
  Matching Steps still uses its separate conservative name-based count.
  Data-set authoring remains later M12 work.
- View/Edit is temporary interface state: it is not saved in a plan or recovery
  record. It affects the settings shown in the current route. Case and Step
  cards remain read-only navigational summaries. Step cards retain contextual
  move, clone, and remove controls; their pages handle editing. View presents plan,
  case, and Step settings through plain read-only summaries. The Case page uses
  independently expandable Steps, Accessibility, Notifications, Browser, and
  Overrides sections, subject to feature visibility. They start closed and keep
  their state per Case while navigating the active plan; replacing the plan
  resets them. The Steps badge shows the authored count and, for Cases with
  shared-step references, the count after expansion. An unresolved reference
  or unsupported nested group displays `?` for the expanded count. Case
  creation requires a name and description and retains both
  in the new Case. Unapplied Case forms also trigger the browser's native
  confirmation before leaving the application. The Plan
  page likewise offers Cases, Shared Steps, Variables, Accessibility, Browser,
  and Overrides; all start closed for a new or imported plan. Their open state
  is remembered while navigating that plan and resets on replacement. Feature
  switches control the optional sections. A browser leave-page confirmation
  protects unapplied Plan form edits when navigating outside the application.
  Step pages use independent accordion sections that start collapsed and retain
  their open state when returning from a Wait; replacing the plan clears it.
  Step cards show their name and description, followed by separate bodies for
  Before waits, a locator, a value, and After waits when present. Wait summaries
  retain their authored order; locator and value previews resolve supported
  variables for the active locale without exposing environment values. A
  decorative staggered icon pattern fills each Step card and adjusts to its size.
  Shared Step reference cards use the same navigable layout, with the reference
  name and description followed by the names of the group's Steps, or an empty
  message when the group has none. Their footer actions do not navigate.
  On the Plan page, shared-group cards also show their name, description and
  Step names, with a Remove action and a size-responsive mixed-action watermark.
  Edit a group's name and description together on its page; applying a rename
  also updates its references.
- Navigate, Click, Type, Fill, Select option, Assert text, Assert HTML, and
  Assert value have dedicated Step routes whose fields switch between editable
  controls and read-only summaries. Case-route cards appear as
  numbered Bootstrap summaries. Navigate combines a separate HTTP/HTTPS
  protocol with an address that contains a host. A variable's effective
  address is checked when prepared for execution;
  Click, Type, Fill, and Select option support Role/Accessible-name, CSS,
  XPath, and Label locators. Type and Fill accept required Text
  or Value strings respectively, including supported variable tokens. Select option has a
  Value-or-Label mode, with tokenized strings, and
  saves exactly one of those fields. Both generic Add and quick-add present the
  four locator choices before opening a type-specific creation form for Click,
  Fill, Type, Select option, and the locator-based assertions. The Click
  page groups Before waits, Locator, After waits, and feature-controlled Overrides
  in an accordion. The Fill page instead orders Before waits, Locator, Value, After
  waits, and feature-controlled Overrides as separate accordion sections. Type
  uses the same order as Fill, with Text in place of Value. Their locator
  sections display the locator directly; Change opens a type chooser followed
  by a validated locator dialog. Select option has a Selection section, while
  Navigate has a URL section and no Locator page. Assertion pages provide
  expected-value, locale, and feature-controlled Override sections; Assert value
  also provides an associated-label section. Saving a replacement locator
  leaves unrelated unapplied Step edits untouched. Wait cards use the same
  responsive column breakpoints as Case and Step cards. The interaction Steps' Overrides author the default-enabled
  `scrollIntoView` setting: enabled stays omitted from portable data while an
  explicit disablement writes `false`. Assert text supports the same four
  locator types and tokenized Expected text values.
  Assert text, Assert HTML, and Assert value have dedicated
  Step-page Locales accordion sections using the catalogue. Case-card summaries
  show the value for the configured Plan Locale or its default fallback. Saving or removing an override updates the saved Step without
  applying unrelated edits. Apply a new associated-label check before adding
  its locale overrides. Assert HTML supports the same four locator types and
  multiline tokenized base and override fields. Assert value supports the same
  four locator types and tokenized expected values; its optional
  associated-label check is an optional always-soft assertion with its own
  default and localized expected values. Each selected string can contain
  variable tokens, resolved after selecting the assertion locale.
  Their Overrides panels also author assertion behaviour: Hard omits the
  contract-default `soft` property, while Soft stores `soft: true`; View mode
  summarizes the selected behaviour.
  Each step-detail component owns its dedicated route-page fields;
  `StepReferences` coordinates ordered data, dialogs, and draft updates for
  Case-route cards. Clone asks for confirmation, then appends a complete,
  independent copy of the selected Step. Add, Clone, Remove, and
  adjacent Promote/Demote controls preserve
  recovery and confirmation behaviour. Reordered step and reference cards
  animate into their new positions; the first and last cards disable the
  unavailable direction. The shared case validator identifies invalid authored
  steps through their issue paths. The Cases section counts Cases with invalid Steps or missing shared groups;
  their cards have red borders. The Step page provides field-level editing context.
  Feature dialogs live beside their owning component or module; shared dialogs
  live in `src/components/controls/dialogs/`. Bootstrap focuses
  their first control after opening, retains a static backdrop, and completes
  hide cleanup before Vue removes them. Secondary dialog actions use Bootstrap
  outlined styling while Save, Create, Download, and destructive confirmations
  retain primary semantic emphasis. Step data is part of the recovered editor
  bundle. A two-tab conflict opens a blocking resolution dialog; the author
  must discard paused local edits or replace the newer saved draft before
  continuing.
- The Case **Notifications** panel optionally configures an IFTTT event and
  the name of the environment variable containing its webhook key. The key
  itself is supplied to the CLI environment and is never entered in the editor.
  The Notifications feature must be enabled to show the panel; hiding it
  preserves configured settings and identifies them with a warning.
  Apply saves valid changes to the draft; turning off the switch inside the
  panel and applying removes the Case configuration while preserving its other
  settings. Hiding the feature is a separate, non-destructive preference.
- Plan, Case, Step, and Wait settings use local mini-forms: field edits remain
  local until a valid **Apply** action updates the editor draft. Apply remains
  disabled for invalid data and fields show feedback on blur. Step and Wait
  routes block navigation away from valid unapplied edits until the author
  discards or applies them. A Bootstrap toast in the application shell confirms
  an applied Step or Wait change; Wait Apply remains on the Wait route so Return
  is explicit.

## Source organization

- `src/components/` contains Vue presentation organized by feature: `plans/`,
  `cases/`, `steps/action/`, `steps/assert/`, `waits/`, and generic
  `controls/`. A feature may keep route pages, details, dialogs, models, or
  controls beneath its own folder when they are not shared.
- `src/services/` contains shared application or document services, including
  `planDraftService` and `validationService`.
- `src/modules/` contains bounded capabilities that own their feature-specific
  services, static data, tests, and controls: accessibility, feedback,
  localization catalogue data, portable bundles, preferences, and recovery.
- `src/localization/` contains the interface i18next setup, resources, and
  remembered interface-language preference. It remains separate from the plan
  locale catalogue and localized assertion values.

The boundary is intentional: a **module** owns a bounded feature capability;
a **service** is shared application or document behaviour with no single
feature owner. Keep shared domain services out of a feature module, and keep
feature-local implementation out of `src/services/`.
