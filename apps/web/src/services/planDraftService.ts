export interface ViewportDraft {
  height?: unknown;
  width?: unknown;
}

export interface PlanBrowserSettingsDraft {
  headless?: boolean;
  timeZone?: string;
  type?: 'chromium';
  viewport?: ViewportDraft;
}

export interface CaseBrowserSettingsDraft {
  timeZone?: string;
  type?: 'chromium';
  viewport?: ViewportDraft;
}

export interface AccessibilitySettingsDraft {
  enabled?: boolean;
  failOnViolation?: boolean;
  tags?: string[];
}

export interface EnvironmentVariableReferenceDraft {
  env: string;
}

export type VariableValueDraft = boolean | number | string | EnvironmentVariableReferenceDraft;

export interface ScalarVariableDefinitionDraft {
  description?: string;
  type?: never;
  default: VariableValueDraft;
  locales?: Record<string, boolean | number | string>;
}

export interface DateVariableDefinitionDraft {
  description?: string;
  type: 'date';
  default?: never;
  base: string;
  offsetDays?: number;
  format: string;
  locales?: Record<string, string>;
}

export type VariableDefinitionDraft = ScalarVariableDefinitionDraft | DateVariableDefinitionDraft;

export interface PlanDraft {
  version: 1;
  id: string;
  name?: string;
  description?: string;
  defaults: {
    accessibility?: AccessibilitySettingsDraft;
    browser?: PlanBrowserSettingsDraft;
    locale: string;
    timeout?: unknown;
  };
  cases: Array<{
    path: string;
  }>;
  variables?: Record<string, VariableDefinitionDraft>;
  sharedSteps?: Record<string, unknown[]>;
  sharedStepsDescriptions?: Record<string, string>;
}

export interface CaseDraft {
  id: string;
  name?: string;
  description?: string;
  variables?: Record<string, VariableDefinitionDraft>;
  dataSets?: Record<string, Record<string, VariableDefinitionDraft>>;
  settings?: Record<string, unknown> & {
    notifications?: { ifttt: { event: string; keyEnv: string } };
    accessibility?: AccessibilitySettingsDraft;
    browser?: CaseBrowserSettingsDraft;
    retryCount?: unknown;
    timeout?: unknown;
  };
  steps: unknown[];
  version: 1;
}

export interface CaseDefaultsUpdate {
  id: string;
  referencePath?: string;
  retryCount: number;
  name: string | undefined;
  description: string | undefined;
}

export interface PlanDefaultsUpdate {
  name: string | undefined;
  description: string | undefined;
  locale: string | undefined;
}

/*
Replaces or removes a Case's IFTTT notification configuration.
---
Inputs: The Case and its optional notification configuration.
---
Output: An independent Case preserving all unrelated settings.
*/
export function updateCaseNotifications(caseDraft: CaseDraft, notifications: { ifttt: { event: string; keyEnv: string } } | undefined): CaseDraft {
  if (notifications === undefined) {
    const { notifications: _, ...settings } = caseDraft.settings ?? {};
    if (Object.keys(settings).length === 0) {
      const { settings: _settings, ...withoutSettings } = caseDraft;
      return withoutSettings;
    }
    return { ...caseDraft, settings };
  }
  return { ...caseDraft, settings: { ...caseDraft.settings, notifications: { ifttt: { ...notifications.ifttt } } } };
}

export interface EditorBundleDraft {
  cases: Record<string, CaseDraft>;
  plan: PlanDraft;
}

export const defaultPlanBrowserSettings: PlanBrowserSettingsDraft = {
  headless: true,
  timeZone: 'America/Toronto',
  viewport: {
    height: 720,
    width: 1280,
  },
};

export const defaultAccessibilitySettings: AccessibilitySettingsDraft = {
  enabled: false,
  failOnViolation: false,
};

/*
Creates the bundled plan used to begin editor-state work.
---
Inputs: None.
---
Output: A fresh editable plan draft with one associated case reference.
*/
export function createBundledPlanDraft(): PlanDraft {
  return {
    version: 1,
    id: 'editor-foundation',
    defaults: {
      accessibility: copyAccessibilitySettings(defaultAccessibilitySettings),
      browser: copyPlanBrowserSettings(defaultPlanBrowserSettings),
      locale: 'en-CA',
    },
    cases: [
      { path: 'cases/landing-page.json' },
    ],
  };
}

/*
Creates the bundled plan together with its in-memory case document drafts.
---
Inputs: None.
---
Output: A fresh editor bundle with one empty version 1 case document.
*/
export function createBundledEditorDraft(): EditorBundleDraft {
  const plan = createBundledPlanDraft();
  return {
    cases: {
      'cases/landing-page.json': { id: 'landing-page', steps: [], version: 1 },
    },
    plan,
  };
}

/*
Creates a new empty version 1 editor bundle for a supplied plan identifier.
---
Inputs: A raw plan identifier entered by the author.
---
Output: A plan with default locale and no case references or case documents.
*/
export function createEmptyEditorDraft(id: string): EditorBundleDraft {
  return {
    cases: {},
    plan: {
      cases: [],
      defaults: { accessibility: copyAccessibilitySettings(defaultAccessibilitySettings), browser: copyPlanBrowserSettings(defaultPlanBrowserSettings), locale: 'en-CA' },
      id,
      version: 1,
    },
  };
}

/*
Migrates a legacy plan-only draft into a bundle with empty case documents.
---
Inputs: A version 1 plan draft whose case documents were not stored separately.
---
Output: A bundle that preserves every reference path and supplies derived case IDs.
*/
export function migratePlanDraftToEditorBundle(plan: PlanDraft): EditorBundleDraft {
  return {
    cases: Object.fromEntries(plan.cases.map((caseReference) => [caseReference.path, createCaseDraft(caseReference.path)])),
    plan: copyPlanDraft(plan),
  };
}

/*
Creates an empty version 1 case document for a reference path.
---
Inputs: A case-reference path.
---
Output: A new case draft with a filename-derived identifier.
*/
export function createCaseDraft(path: string): CaseDraft {
  return { id: deriveCaseId(path), steps: [], version: 1 };
}

/*
Copies the current supported plan-draft shape into plain browser-storable data.
---
Inputs: A possibly reactive plan draft.
---
Output: An independent plain draft snapshot for local recovery.
*/
export function copyPlanDraft(plan: PlanDraft): PlanDraft {
  return {
    version: plan.version,
    id: plan.id,
    ...(plan.name === undefined ? {} : { name: plan.name }),
    ...(plan.description === undefined ? {} : { description: plan.description }),
    defaults: {
      ...(plan.defaults.accessibility === undefined ? {} : { accessibility: copyAccessibilitySettings(plan.defaults.accessibility) }),
      ...(plan.defaults.browser === undefined ? {} : { browser: copyPlanBrowserSettings(plan.defaults.browser) }),
      locale: plan.defaults.locale,
      ...(plan.defaults.timeout === undefined ? {} : { timeout: plan.defaults.timeout }),
    },
    cases: plan.cases.map((caseReference) => ({ path: caseReference.path })),
    ...(plan.sharedSteps === undefined ? {} : { sharedSteps: copySharedSteps(plan.sharedSteps) }),
    ...(plan.sharedStepsDescriptions === undefined ? {} : { sharedStepsDescriptions: { ...plan.sharedStepsDescriptions } }),
    ...(plan.variables === undefined ? {} : { variables: copyPlanVariables(plan.variables) }),
  };
}

/*
Copies plan shared-step groups without retaining mutable step data.
---
Inputs: Plan-level shared-step groups from an editable draft.
---
Output: Independent shared-step groups suitable for a plain snapshot.
*/
function copySharedSteps(sharedSteps: Record<string, unknown[]>): Record<string, unknown[]> {
  return Object.fromEntries(Object.entries(sharedSteps).map(([id, steps]) => [id, steps.map(copyPlainValue)]));
}

/*
Copies plan-level variable definitions without retaining mutable nested values.
---
Inputs: Plan-level variable definitions from an editable draft.
---
Output: Independent variable definitions suitable for a plain snapshot.
*/
function copyPlanVariables(variables: Record<string, VariableDefinitionDraft>): Record<string, VariableDefinitionDraft> {
  return Object.fromEntries(Object.entries(variables).map(([name, definition]) => [name, copyVariableDefinition(definition)]));
}

/*
Copies a scalar or Date variable without retaining nested values.
---
Inputs: An editor variable definition.
---
Output: An independent variable definition.
*/
function copyVariableDefinition(definition: VariableDefinitionDraft): VariableDefinitionDraft {
  if ('type' in definition && definition.type === 'date') {
    return { ...definition, ...(definition.locales === undefined ? {} : { locales: { ...definition.locales } }) };
  }
  const scalar = definition as ScalarVariableDefinitionDraft;
  return { default: copyVariableValue(scalar.default), ...(scalar.description === undefined ? {} : { description: scalar.description }), ...(scalar.locales === undefined ? {} : { locales: { ...scalar.locales } }) };
}

/*
Copies a variable default while preserving its protected-value representation.
---
Inputs: A scalar value or environment-variable reference.
---
Output: An independent scalar or environment-variable reference.
*/
function copyVariableValue(value: VariableValueDraft): VariableValueDraft {
  return typeof value === 'object' ? { env: value.env } : value;
}

/*
Copies a bundle into independent plain data for browser-local recovery.
---
Inputs: A possibly reactive editor bundle draft.
---
Output: A detached plan and case-document snapshot.
*/
export function copyEditorBundleDraft(draft: EditorBundleDraft): EditorBundleDraft {
  return {
    cases: Object.fromEntries(Object.entries(draft.cases).map(([path, caseDraft]) => [path, copyPlainValue(caseDraft) as CaseDraft])),
    plan: copyPlanDraft(draft.plan),
  };
}

/*
Copies nested step data into browser-cloneable plain values.
---
Inputs: A primitive, array, or object held in a possibly reactive case step.
---
Output: An independent plain value suitable for IndexedDB storage.
*/
function copyPlainValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(copyPlainValue);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, nestedValue]) => [key, copyPlainValue(nestedValue)]));
  }
  return value;
}

/*
Appends an independent copy of one selected Case Step.
---
Inputs: A Step list and the index of the Step to clone.
---
Output: A new list with a detached clone, or the original list for an invalid index.
*/
export function cloneCaseStep(steps: unknown[], index: number): unknown[] {
  if (!Number.isInteger(index) || index < 0 || index >= steps.length) {
    return steps;
  }
  return [...steps, copyPlainValue(steps[index])];
}

/*
Copies browser defaults into independent plain editable data.
---
Inputs: Plan-level browser settings from an editor draft.
---
Output: An independent browser-settings value.
*/
function copyPlanBrowserSettings(settings: PlanBrowserSettingsDraft): PlanBrowserSettingsDraft {
  return {
    ...(settings.headless === undefined ? {} : { headless: settings.headless }),
    ...(settings.timeZone === undefined ? {} : { timeZone: settings.timeZone }),
    ...(settings.type === undefined ? {} : { type: settings.type }),
    ...(settings.viewport === undefined ? {} : {
      viewport: {
        ...(settings.viewport.height === undefined ? {} : { height: settings.viewport.height }),
        ...(settings.viewport.width === undefined ? {} : { width: settings.viewport.width }),
      },
    }),
  };
}

/*
Copies supported accessibility settings into independent plain editable data.
---
Inputs: Plan or case accessibility settings from an editor draft.
---
Output: An independent accessibility-settings value.
*/
function copyAccessibilitySettings(settings: AccessibilitySettingsDraft): AccessibilitySettingsDraft {
  return {
    ...(settings.enabled === undefined ? {} : { enabled: settings.enabled }),
    ...(settings.failOnViolation === undefined ? {} : { failOnViolation: settings.failOnViolation }),
    ...(settings.tags === undefined ? {} : { tags: [...settings.tags] }),
  };
}

/*
Derives a safe initial case identifier from a case-reference path.
---
Inputs: A relative case-reference path.
---
Output: A non-empty identifier suitable for a new version 1 case document.
*/
function deriveCaseId(path: string): string {
  const filename = path.split('/').at(-1)?.replace(/\.json$/i, '') ?? '';
  return filename.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new-case';
}

/*
Replaces the plan locale while preserving the rest of the draft.
---
Inputs: An existing plan draft and raw locale input.
---
Output: A new draft containing the raw locale value.
*/
export function updatePlanLocale(plan: PlanDraft, locale: string): PlanDraft {
  return {
    ...plan,
    defaults: {
      ...plan.defaults,
      locale,
    },
  };
}

/*
Replaces plan-level browser defaults while preserving other plan data.
---
Inputs: An existing plan draft and replacement browser settings.
---
Output: A new draft containing independent browser-default data.
*/
export function updatePlanBrowserSettings(plan: PlanDraft, browser: PlanBrowserSettingsDraft): PlanDraft {
  return {
    ...plan,
    defaults: {
      ...plan.defaults,
      browser: copyPlanBrowserSettings(browser),
    },
  };
}

/*
Replaces plan-level accessibility defaults while preserving other plan data.
---
Inputs: An existing plan draft and replacement accessibility settings.
---
Output: A new draft containing independent accessibility-default data.
*/
export function updatePlanAccessibilitySettings(plan: PlanDraft, accessibility: AccessibilitySettingsDraft): PlanDraft {
  return {
    ...plan,
    defaults: {
      ...plan.defaults,
      accessibility: copyAccessibilitySettings(accessibility),
    },
  };
}

/*
Replaces the plan-wide step timeout while preserving other plan defaults.
---
Inputs: An existing plan draft and an optional raw timeout value.
---
Output: A new plan draft with its timeout default replaced or omitted.
*/
export function updatePlanTimeout(plan: PlanDraft, timeout: unknown | undefined): PlanDraft {
  if (timeout === undefined) {
    const { timeout: _, ...defaultsWithoutTimeout } = plan.defaults;
    return { ...plan, defaults: defaultsWithoutTimeout };
  }
  return {
    ...plan,
    defaults: {
      ...plan.defaults,
      timeout,
    },
  };
}

/*
Adds or replaces a named plan-level variable without mutating the source plan.
---
Inputs: A plan, variable name, replacement definition, and optional prior name.
---
Output: A plan containing the independent named variable definition.
*/
export function savePlanVariable(plan: PlanDraft, name: string, definition: VariableDefinitionDraft, previousName?: string): PlanDraft {
  const variables = copyPlanVariables(plan.variables ?? {});
  if (previousName !== undefined && previousName !== name) {
    delete variables[previousName];
  }
  variables[name] = copyVariableDefinition(definition);
  return { ...plan, variables };
}

/*
Removes one named plan-level variable without mutating the source plan.
---
Inputs: A plan and variable name.
---
Output: A plan with the variable omitted, including omission of an empty collection.
*/
export function removePlanVariable(plan: PlanDraft, name: string): PlanDraft {
  const variables = copyPlanVariables(plan.variables ?? {});
  delete variables[name];
  if (Object.keys(variables).length === 0) {
    const { variables: _, ...planWithoutVariables } = plan;
    return planWithoutVariables;
  }
  return { ...plan, variables };
}

/*
Replaces optional case-level browser overrides without changing case steps.
---
Inputs: A case draft and an optional replacement browser override.
---
Output: A case draft with browser settings added, replaced, or omitted.
*/
export function updateCaseBrowserSettings(caseDraft: CaseDraft, browser: CaseBrowserSettingsDraft | undefined): CaseDraft {
  if (browser === undefined) {
    const { browser: _, ...remainingSettings } = caseDraft.settings ?? {};
    if (Object.keys(remainingSettings).length === 0) {
      const { settings: _, ...caseWithoutSettings } = caseDraft;
      return caseWithoutSettings;
    }
    return { ...caseDraft, settings: remainingSettings };
  }
  return {
    ...caseDraft,
    settings: {
      ...caseDraft.settings,
      browser: {
        ...(browser.timeZone === undefined ? {} : { timeZone: browser.timeZone }),
        ...(browser.type === undefined ? {} : { type: browser.type }),
        ...(browser.viewport === undefined ? {} : {
          viewport: {
            ...(browser.viewport.height === undefined ? {} : { height: browser.viewport.height }),
            ...(browser.viewport.width === undefined ? {} : { width: browser.viewport.width }),
          },
        }),
      },
    },
  };
}

/*
Replaces optional case accessibility overrides without changing case steps.
---
Inputs: A case draft and an optional replacement accessibility override.
---
Output: A case draft with accessibility settings added, replaced, or omitted.
*/
export function updateCaseAccessibilitySettings(caseDraft: CaseDraft, accessibility: AccessibilitySettingsDraft | undefined): CaseDraft {
  if (accessibility === undefined) {
    const { accessibility: _, ...remainingSettings } = caseDraft.settings ?? {};
    if (Object.keys(remainingSettings).length === 0) {
      const { settings: _, ...caseWithoutSettings } = caseDraft;
      return caseWithoutSettings;
    }
    return { ...caseDraft, settings: remainingSettings };
  }
  return {
    ...caseDraft,
    settings: {
      ...caseDraft.settings,
      accessibility: copyAccessibilitySettings(accessibility),
    },
  };
}

/*
Adds, replaces, or removes one case-level step timeout override.
---
Inputs: A case draft and an optional raw timeout value.
---
Output: A case draft with timeout settings added, replaced, or omitted.
*/
export function updateCaseTimeout(caseDraft: CaseDraft, timeout: unknown | undefined): CaseDraft {
  if (timeout === undefined) {
    const { timeout: _, ...remainingSettings } = caseDraft.settings ?? {};
    if (Object.keys(remainingSettings).length === 0) {
      const { settings: _, ...caseWithoutSettings } = caseDraft;
      return caseWithoutSettings;
    }
    return { ...caseDraft, settings: remainingSettings };
  }
  return {
    ...caseDraft,
    settings: {
      ...caseDraft.settings,
      timeout,
    },
  };
}

/*
Applies the Case Default form as one immutable update.
---
Inputs: A Case draft and its validated Default values.
---
Output: An updated Case preserving its other settings and steps.
*/
export function updateCaseDefaults(caseDraft: CaseDraft, values: CaseDefaultsUpdate): CaseDraft {
  const { name: _previousName, description: _previousDescription, ...withoutMetadata } = caseDraft;
  const updated = { ...withoutMetadata, id: values.id, ...(values.name === undefined ? {} : { name: values.name }), ...(values.description === undefined ? {} : { description: values.description }) };
  if (values.retryCount === 0 && caseDraft.settings?.retryCount === undefined) {
    return updated;
  }
  return { ...updated, settings: { ...caseDraft.settings, retryCount: values.retryCount } };
}

/*
Adds a supplied case reference without changing existing references.
---
Inputs: An existing editable plan draft.
---
Output: A new draft with one empty case-reference path.
*/
export function addCaseReference(plan: PlanDraft, path: string): PlanDraft {
  return { ...plan, cases: [...plan.cases, { path }] };
}

/*
Replaces one raw case-reference path by its current index.
---
Inputs: A draft, reference index, and entered path.
---
Output: A new draft preserving all other references.
*/
export function updateCaseReference(plan: PlanDraft, index: number, path: string): PlanDraft {
  return { ...plan, cases: plan.cases.map((reference, candidateIndex) => candidateIndex === index ? { path } : reference) };
}

/*
Removes one case reference after the caller has confirmed the action.
---
Inputs: A draft and reference index.
---
Output: A new draft without the selected reference.
*/
export function removeCaseReference(plan: PlanDraft, index: number): PlanDraft {
  return { ...plan, cases: plan.cases.filter((_, candidateIndex) => candidateIndex !== index) };
}

/*
Moves one case reference to another valid position without changing the source draft.
---
Inputs: A plan draft, source reference index, and destination reference index.
---
Output: A draft with reordered references, or an unchanged-copy for an invalid move.
*/
export function moveCaseReference(plan: PlanDraft, fromIndex: number, toIndex: number): PlanDraft {
  if (fromIndex < 0 || fromIndex >= plan.cases.length || toIndex < 0 || toIndex >= plan.cases.length) {
    return { ...plan, cases: [...plan.cases] };
  }
  const cases = [...plan.cases];
  const [caseReference] = cases.splice(fromIndex, 1);
  if (caseReference === undefined) {
    return { ...plan, cases: [...plan.cases] };
  }
  cases.splice(toIndex, 0, caseReference);
  return { ...plan, cases };
}

/*
Moves one step to another valid position without changing the source list.
---
Inputs: A step list, source index, and destination index.
---
Output: A reordered copy, or an unchanged copy for an invalid move.
*/
export function moveCaseStep(steps: unknown[], fromIndex: number, toIndex: number): unknown[] {
  if (fromIndex < 0 || fromIndex >= steps.length || toIndex < 0 || toIndex >= steps.length) {
    return [...steps];
  }
  const reordered = [...steps];
  const [step] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, step);
  return reordered;
}

/*
Updates or clears one case-step timeout without changing its action data.
---
Inputs: A step list, target index, and raw timeout value.
---
Output: A copied step list with the target timeout updated or removed.
*/
export function updateCaseStepTimeout(steps: unknown[], index: number, timeout: number | string): unknown[] {
  return steps.map((step, candidateIndex) => {
    if (candidateIndex !== index || typeof step !== 'object' || step === null) {
      return step;
    }
    const { timeout: _, ...stepWithoutTimeout } = step as Record<string, unknown>;
    return timeout === '' ? stepWithoutTimeout : { ...stepWithoutTimeout, timeout };
  });
}

/*
Updates one interaction step's scrolling option without changing its action data.
---
Inputs: A step list, target index, and whether the target should be scrolled into view.
---
Output: A copied step list with the default enabled setting omitted.
*/
export function updateCaseInteractionScrollIntoView(steps: unknown[], index: number, enabled: boolean): unknown[] {
  return steps.map((step, candidateIndex) => {
    if (candidateIndex !== index || typeof step !== 'object' || step === null) {
      return step;
    }
    const record = step as Record<string, unknown>;
    if (!['click', 'fill', 'selectOption', 'type'].includes(record.action as string)) {
      return step;
    }
    const { scrollIntoView: _, ...stepWithoutScrollIntoView } = record;
    return enabled ? stepWithoutScrollIntoView : { ...stepWithoutScrollIntoView, scrollIntoView: false };
  });
}

/*
Updates an assertion's soft-failure setting without storing the hard default.
---
Inputs: A step list, target assertion index, and selected soft-failure setting.
---
Output: A copied list with `soft: true` or no `soft` property for hard assertions.
*/
export function updateCaseAssertionSoft(steps: unknown[], index: number, soft: boolean): unknown[] {
  return steps.map((step, candidateIndex) => {
    if (candidateIndex !== index || typeof step !== 'object' || step === null) {
      return step;
    }
    const action = (step as { action?: unknown }).action;
    if (action !== 'assertText' && action !== 'assertHtml' && action !== 'assertValue') {
      return step;
    }
    const { soft: _, ...withoutSoft } = step as Record<string, unknown>;
    return soft ? { ...withoutSoft, soft: true } : withoutSoft;
  });
}

/*
Updates or clears one interaction wait list without changing the source step data.
---
Inputs: A step list, target index, wait-list property, and replacement wait items.
---
Output: A copied step list with the selected wait list updated or omitted when empty.
*/
export function updateCaseStepWaitList(steps: unknown[], index: number, list: 'after' | 'before', items: unknown[]): unknown[] {
  return steps.map((step, candidateIndex) => {
    if (candidateIndex !== index || typeof step !== 'object' || step === null) {
      return step;
    }
    const { [list]: _, ...stepWithoutList } = step as Record<string, unknown>;
    return items.length === 0 ? stepWithoutList : { ...stepWithoutList, [list]: items.map(copyPlainValue) };
  });
}
