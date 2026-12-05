import type { CaseDraft, PlanDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import { defaultAccessibilitySettings, defaultPlanBrowserSettings } from '../../services/planDraftService';
import { editorFeatures, type EditorFeature } from './featurePreferenceService';

/*
Checks whether a JSON-like value contains a non-empty named property.
---
Inputs: A plan fragment and a property name.
---
Output: Whether the property appears with a meaningful value.
*/
function containsProperty(value: unknown, key: string): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => containsProperty(item, key));
  }
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return Object.entries(value).some(([name, item]) => (name === key && item !== undefined && (typeof item !== 'object' || item === null || Object.keys(item).length > 0)) || containsProperty(item, key));
}

/*
Checks whether a case references a plan variable with locale overrides.
---
Inputs: A case fragment and plan variable definitions.
---
Output: Whether a referenced plan variable has locale overrides.
*/
function referencesLocalizedVariable(value: unknown, variables: Record<string, VariableDefinitionDraft> | undefined): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => referencesLocalizedVariable(item, variables));
  }
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const reference = value as Record<string, unknown>;
  if (typeof reference.var === 'string' && containsProperty(variables?.[reference.var], 'locales')) {
    return true;
  }
  return Object.values(reference).some((item) => referencesLocalizedVariable(item, variables));
}

/*
Finds hidden non-default settings and variables belonging to a plan.
---
Inputs: A plan and the current feature preferences.
---
Output: Hidden features that contain meaningful plan-level settings.
*/
export function hiddenPlanFeatures(plan: PlanDraft): EditorFeature[] {
  const browser = plan.defaults.browser;
  const accessibility = plan.defaults.accessibility;
  const customBrowser = browser !== undefined && ((browser.headless !== undefined && browser.headless !== defaultPlanBrowserSettings.headless) || (browser.timeZone !== undefined && browser.timeZone !== defaultPlanBrowserSettings.timeZone) || (browser.viewport?.width !== undefined && browser.viewport.width !== defaultPlanBrowserSettings.viewport?.width) || (browser.viewport?.height !== undefined && browser.viewport.height !== defaultPlanBrowserSettings.viewport?.height));
  const customAccessibility = accessibility !== undefined && ((accessibility.enabled ?? defaultAccessibilitySettings.enabled) !== defaultAccessibilitySettings.enabled || (accessibility.failOnViolation ?? defaultAccessibilitySettings.failOnViolation) !== defaultAccessibilitySettings.failOnViolation || (accessibility.tags?.length ?? 0) > 0);
  const used: Record<EditorFeature, boolean> = {
    locale: plan.defaults.locale !== 'en-CA' || containsProperty(plan.variables, 'locales'),
    variables: Object.keys(plan.variables ?? {}).length > 0,
    browser: customBrowser,
    overrides: plan.defaults.timeout !== undefined && plan.defaults.timeout !== 30_000,
    accessibility: customAccessibility,
    sharedSteps: Object.keys(plan.sharedSteps ?? {}).length > 0,
    notifications: false,
  };
  return (Object.keys(used) as EditorFeature[]).filter((feature) => used[feature] && !editorFeatures.value[feature]);
}

/*
Finds hidden settings and step features belonging to one case.
---
Inputs: A case draft and the plan's variable definitions.
---
Output: Hidden features represented by that case and its steps.
*/
export function hiddenCaseFeatures(caseDraft: CaseDraft | undefined, planVariables: Record<string, VariableDefinitionDraft> | undefined): EditorFeature[] {
  if (caseDraft === undefined) {
    return [];
  }
  const hasVariable = containsProperty(caseDraft, 'var') || containsProperty(caseDraft, 'variables');
  const used: Record<EditorFeature, boolean> = {
    locale: containsProperty(caseDraft, 'locales') || referencesLocalizedVariable(caseDraft, planVariables),
    variables: hasVariable,
    browser: caseDraft.settings?.browser !== undefined,
    overrides: caseDraft.settings?.timeout !== undefined || caseDraft.steps.some((step) => typeof step === 'object' && step !== null && (('timeout' in step && step.timeout !== undefined) || ('scrollIntoView' in step && step.scrollIntoView === false) || ('soft' in step && step.soft === true))),
    accessibility: caseDraft.settings?.accessibility !== undefined,
    sharedSteps: caseDraft.steps.some((step) => typeof step === 'object' && step !== null && 'action' in step && step.action === 'sharedSteps'),
    notifications: caseDraft.settings?.notifications !== undefined,
  };
  return (Object.keys(used) as EditorFeature[]).filter((feature) => used[feature] && !editorFeatures.value[feature]);
}
