<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, toRaw, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import { updateCaseAssertionSoft, updateCaseInteractionScrollIntoView, updateCaseStepTimeout, updateCaseStepWaitList, type AccessibilitySettingsDraft, type CaseDraft, type PlanBrowserSettingsDraft, type VariableDefinitionDraft } from '../../../services/planDraftService';
import CaseDetails from '../../cases/details/CaseDetails.vue';
import NavigateStepPage from '../action/pages/NavigateStepPage.vue';
import ClickStepPage from '../action/pages/ClickStepPage.vue';
import TypeStepPage from '../action/pages/TypeStepPage.vue';
import FillStepPage from '../action/pages/FillStepPage.vue';
import SelectOptionStepPage from '../action/pages/SelectOptionStepPage.vue';
import AssertTextStepPage from '../assert/pages/AssertTextStepPage.vue';
import AssertHtmlStepPage from '../assert/pages/AssertHtmlStepPage.vue';
import AssertValueStepPage from '../assert/pages/AssertValueStepPage.vue';
import LocaleOverrideDialog from '../assert/dialogs/LocaleOverrideDialog.vue';
import ConfirmationModal from '../../controls/dialogs/ConfirmationModal.vue';
import WaitPage from '../../waits/pages/WaitPage.vue';
import { showAppliedChanges } from '../../../modules/feedback/applyFeedback';
import { createAssertionExpectation } from '../../../services/assertionExpectationService';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import StepReferences from '../StepReferences.vue';
import StepDescription from '../StepDescription.vue';

const props = defineProps<{
  caseCount: number;
  caseDrafts: Record<string, CaseDraft>;
  caseIndex: number;
  casePath: string;
  editing: boolean;
  planAccessibility: AccessibilitySettingsDraft | undefined;
  planBrowser: PlanBrowserSettingsDraft | undefined;
  planLocale: string;
  planVariables: Record<string, VariableDefinitionDraft>;
  planTimeout: unknown;
  sharedStepsId?: string;
  sharedGroups?: Record<string, unknown[]>;
}>();
const emit = defineEmits<{
  'update:steps': [path: string, steps: unknown[]];
}>();
const route = useRoute();

/*
Reads the name of the current route.
---
Inputs: The active router location.
---
Output: The active route name.
*/
const routeName = computed(
  () => route.name === 'shared-step' ? 'step' : route.name === 'shared-wait' ? 'wait' : route.name
);
const router = useRouter();
const { t } = useTranslation();

/*
Determines the step index addressed by the current route.
---
Inputs: The route step-index parameter.
---
Output: The numeric step index.
*/
const stepIndex = computed(
  () => Number(route.params.stepIndex)
);

/*
Determines the case that owns the current step.
---
Inputs: The case draft collection and active case path.
---
Output: The selected case draft, when present.
*/
const selectedCase = computed(
  () => props.caseDrafts[props.casePath]
);
const formSteps = ref<unknown[]>([]);
const formDescription = ref('');

/*
Determines the step selected by the current route.
---
Inputs: The local step form and routed step index.
---
Output: The selected local step, when present.
*/
const selectedStep = computed(
  () => formSteps.value[stepIndex.value]
);

/*
Provides the selected step's locally editable description.
---
Inputs: The selected step and its replacement description.
---
Output: A description field that remains local until Apply.
*/
const stepDescription = computed({
  get: () => formDescription.value,
  set: (description: string) => {
    formDescription.value = description;
  },
});
provide('stagehandStepDescription', stepDescription);

/*
Builds a read-only preview of the referenced group's steps in the calling Case context.
---
Inputs: The selected reference, available groups, and calling Case.
---
Output: A case-shaped preview when the selected group exists.
*/
const sharedPreviewDrafts = computed<Record<string, CaseDraft> | undefined>(
  () => {
    const id = (selectedStep.value as { id?: unknown } | undefined)?.id;
    if (typeof id !== 'string' || !Object.hasOwn(props.sharedGroups ?? {}, id) || selectedCase.value === undefined) {
      return undefined;
    }
    return { preview: { ...selectedCase.value, steps: props.sharedGroups![id]! } };
  }
);
provide('stagehandHiddenVariableContext', computed(() => ({ locale: props.planLocale, planVariables: props.planVariables, caseDraft: selectedCase.value, step: selectedStep.value })));

/*
Determines the timeout inherited by the current step.
---
Inputs: The case timeout and plan timeout.
---
Output: The case timeout, plan timeout, or 30,000 ms default.
*/
const effectiveCaseTimeout = computed(
  () => {
    const caseTimeout = selectedCase.value?.settings?.timeout;
    if (typeof caseTimeout === 'number') {
      return caseTimeout;
    }
    return typeof props.planTimeout === 'number' ? props.planTimeout : 30_000;
  }
);
type LocalizedAssertionAction = 'assertHtml' | 'assertText' | 'assertValue';
type LocalizedExpectedTarget = 'associatedLabel' | 'expected';
type LocalizedExpectation = { default: string | { var: string }; locales?: Record<string, string> };

interface LocaleDialogState {
  action: LocalizedAssertionAction;
  locale: string;
  originalLocale?: string;
  target: LocalizedExpectedTarget;
  value: string;
}

const localeDialog = ref<LocaleDialogState>();
const pendingLocaleOverrideRemoval = ref<{ action: LocalizedAssertionAction; override: { locale: string; value: string }; target: LocalizedExpectedTarget }>();
const pendingNavigation = ref<string>();
const pendingPanelSwitch = ref<() => void>();
let navigationConfirmed = false;
let pendingLiteralLocales: Record<string, string> | undefined;

/*
Determines locales unavailable to the current locale-override form.
---
Inputs: The locale dialog state and existing localized expected values.
---
Output: Locale tags already used by another override.
*/
const unavailableLocales = computed(
  () => {
    const current = getLocalizedExpected(localeDialog.value?.target ?? 'expected');
    return Object.keys(current.locales ?? {}).filter((locale) => locale !== localeDialog.value?.locale);
  }
);

watch(() => props.caseDrafts[props.casePath]?.steps, (steps) => {
  pendingLiteralLocales = undefined;
  formSteps.value = steps === undefined ? [] : copyStepValues(steps) as unknown[];
}, { immediate: true });

watch(() => [props.casePath, stepIndex.value], () => {
  pendingLiteralLocales = undefined;
  const step = selectedStep.value as { description?: unknown } | undefined;
  formDescription.value = typeof step?.description === 'string' ? step.description : '';
}, { immediate: true });

/*
Copies reactive step values into plain data without structured cloning proxies.
---
Inputs: A primitive, array, or object from a Vue-reactive step list.
---
Output: An independent plain value safe to persist in the editor draft.
*/
function copyStepValues(value: unknown): unknown {
  const rawValue = toRaw(value);
  if (Array.isArray(rawValue)) {
    return rawValue.map(copyStepValues);
  }
  if (typeof rawValue === 'object' && rawValue !== null) {
    return Object.fromEntries(Object.entries(rawValue).map(([key, nestedValue]) => [key, copyStepValues(nestedValue)]));
  }
  return rawValue;
}

/*
Determines whether the local step form differs from its persisted steps.
---
Inputs: The local step form and persisted case steps.
---
Output: Whether leaving would discard local changes.
*/
const hasUnappliedChanges = computed(
  () => JSON.stringify(copyStepValues(formSteps.value)) !== JSON.stringify(copyStepValues(props.caseDrafts[props.casePath]?.steps ?? [])) || formDescription.value !== ((props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { description?: string } | undefined)?.description ?? '')
);

/*
Requests a panel change while protecting an unapplied description.
---
Inputs: A callback that selects the requested panel.
---
Output: An immediate switch or a pending discard confirmation.
*/
function requestStepPanelChange(changePanel: () => void): void {
  const saved = (props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { description?: string } | undefined)?.description ?? '';
  if (formDescription.value !== saved) {
    pendingPanelSwitch.value = changePanel;
    return;
  }
  changePanel();
}
provide('stagehandRequestStepPanelChange', requestStepPanelChange);

/*
Discards an unapplied description before changing panels.
---
Inputs: The pending panel change and saved description.
---
Output: The requested panel is selected with its saved description.
*/
function discardDescriptionAndSwitch(): void {
  const changePanel = pendingPanelSwitch.value;
  pendingPanelSwitch.value = undefined;
  formDescription.value = (props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { description?: string } | undefined)?.description ?? '';
  changePanel?.();
}

/*
Confirms navigation that would discard unapplied Step-form changes.
---
Inputs: A destination captured by the route-leave guard.
---
Output: Navigation resumes only after explicit confirmation.
*/
function discardUnappliedChanges(): void {
  const destination = pendingNavigation.value;
  pendingNavigation.value = undefined;
  if (destination === undefined) {
    return;
  }
  navigationConfirmed = true;
  void router.push(destination);
}

const removeNavigationGuard = router.beforeEach((to) => {
  if (navigationConfirmed || !hasUnappliedChanges.value) {
    navigationConfirmed = false;
    return true;
  }
  pendingNavigation.value = to.fullPath;
  return false;
});

onBeforeUnmount(removeNavigationGuard);

/*
Updates one step timeout from its dedicated page.
---
Inputs: A raw timeout replacement for the selected step.
---
Output: A replacement step list for the selected case.
*/
function updateTimeout(timeout: number | string): void {
  if (selectedCase.value === undefined) {
    return;
  }
  formSteps.value = updateCaseStepTimeout(formSteps.value, stepIndex.value, timeout);
}

/*
Updates the selected interaction's scrolling behaviour.
---
Inputs: Whether the selected interaction should scroll its target into view.
---
Output: A replacement step list for the selected case.
*/
function updateScrollIntoView(enabled: boolean): void {
  if (selectedCase.value === undefined) {
    return;
  }
  formSteps.value = updateCaseInteractionScrollIntoView(formSteps.value, stepIndex.value, enabled);
}

/*
Updates one selected step wait list from the Step page.
---
Inputs: A Before-or-After property name and its replacement wait items.
---
Output: A replacement selected step with empty lists omitted.
*/
function updateStepWaitList(list: 'after' | 'before', items: unknown[]): void {
  if (selectedCase.value === undefined) {
    return;
  }
  formSteps.value = updateCaseStepWaitList(formSteps.value, stepIndex.value, list, items);
  emit('update:steps', props.casePath, copyStepValues(formSteps.value) as unknown[]);
  showAppliedChanges();
}

/*
Updates the selected Navigate URL from its dedicated page.
---
Inputs: A replacement URL string.
---
Output: A replacement step list for the selected case.
*/
function updateNavigateUrl(url: string | { var: string }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, url };
  formSteps.value = steps;
}

/*
Updates the local shared-group reference without changing the saved Case.
---
Inputs: The selected group identifier.
---
Output: A local step draft that can be applied explicitly.
*/
function updateSharedReference(id: string): void {
  if (typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, id };
  formSteps.value = steps;
}

/*
Updates the protocol of the selected Navigate step.
---
Inputs: The selected HTTP protocol.
---
Output: An updated local step draft.
*/
function updateNavigateProtocol(protocol: 'http://' | 'https://'): void {
  if (typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, protocol };
  formSteps.value = steps;
}

/*
Updates the selected Click locator from its dedicated page.
---
Inputs: A replacement role/name locator.
---
Output: A replacement step list for the selected case.
*/
function updateClickLocator(locator: { name?: string; role: string }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, locator };
  formSteps.value = steps;
}

/*
Updates selected Type fields from its dedicated page.
---
Inputs: A partial replacement for the selected Type step.
---
Output: A replacement step list for the selected case.
*/
function updateTypeStep(fields: { locator?: { name?: string; role: string }; text?: string | { var: string } }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, ...fields };
  formSteps.value = steps;
}

/*
Updates selected Fill fields from its dedicated page.
---
Inputs: A partial replacement for the selected Fill step.
---
Output: A replacement step list for the selected case.
*/
function updateFillStep(fields: { locator?: { name?: string; role: string }; value?: string | { var: string } }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, ...fields };
  formSteps.value = steps;
}

/*
Updates selected Select option fields from its dedicated page.
---
Inputs: A partial replacement for the selected Select option step.
---
Output: A replacement step list for the selected case.
*/
function updateSelectOptionStep(fields: { label?: string | { var: string }; locator?: { name?: string; role: string }; value?: string | { var: string } }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  const current = selectedStep.value as { label?: string | { var: string }; value?: string | { var: string } };
  const next = { ...current, ...fields };
  if (fields.label !== undefined) {
    delete next.value;
  }
  if (fields.value !== undefined) {
    delete next.label;
  }
  steps[stepIndex.value] = next;
  formSteps.value = steps;
}

/*
Updates selected Assert text fields from its dedicated page.
---
Inputs: A partial replacement for the selected Assert text step.
---
Output: A replacement step list for the selected case.
*/
function updateAssertTextStep(fields: { expected?: LocalizedExpectation; locator?: { name?: string; role: string } }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, ...fields };
  formSteps.value = steps;
}

/*
Updates selected Assert HTML fields from its dedicated page.
---
Inputs: A partial replacement for the selected Assert HTML step.
---
Output: A replacement step list for the selected case.
*/
function updateAssertHtmlStep(fields: { expected?: LocalizedExpectation; locator?: { name?: string; role: string } }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = { ...selectedStep.value, ...fields };
  formSteps.value = steps;
}

/*
Updates selected Assert value fields from its dedicated page.
---
Inputs: A partial replacement for the selected Assert value step.
---
Output: A replacement step list for the selected case.
*/
function updateAssertValueStep(fields: { associatedLabel?: LocalizedExpectation | undefined; expected?: LocalizedExpectation; locator?: { name?: string; role: string } }): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  const next = { ...selectedStep.value, ...fields };
  if ('associatedLabel' in fields && fields.associatedLabel === undefined) {
    delete next.associatedLabel;
  }
  steps[stepIndex.value] = next;
  formSteps.value = steps;
}

/*
Gets the localized expected-value structure for the selected assertion.
---
Inputs: The current selected step.
---
Output: A complete expected-value structure safe to update.
*/
function getLocalizedExpected(target: LocalizedExpectedTarget = 'expected'): LocalizedExpectation {
  if (typeof selectedStep.value !== 'object' || selectedStep.value === null || !(target in selectedStep.value)) {
    return { default: '' };
  }
  const expected = (selectedStep.value as { associatedLabel?: unknown; expected?: unknown })[target];
  if (typeof expected !== 'object' || expected === null || !('default' in expected) || (typeof expected.default !== 'string' && (typeof expected.default !== 'object' || expected.default === null || !('var' in expected.default) || typeof expected.default.var !== 'string'))) {
    return { default: '' };
  }
  const locales = 'locales' in expected && typeof expected.locales === 'object' && expected.locales !== null ? expected.locales as Record<string, string> : undefined;
  return { default: typeof expected.default === 'string' ? expected.default : { var: expected.default.var as string }, locales };
}

/*
Updates the selected localized assertion using its specific action type.
---
Inputs: The assertion action and its replacement expected-value structure.
---
Output: A replacement selected assertion step.
*/
function updateLocalizedExpected(action: LocalizedAssertionAction, target: LocalizedExpectedTarget, expected: LocalizedExpectation): void {
  if (action === 'assertValue' && target === 'associatedLabel') {
    updateAssertValueStep({ associatedLabel: expected });
    return;
  }
  if (action === 'assertHtml') {
    updateAssertHtmlStep({ expected });
    return;
  }
  if (action === 'assertValue') {
    updateAssertValueStep({ expected });
    return;
  }
  updateAssertTextStep({ expected });
}

/*
Changes an assertion default while keeping pending literal locales recoverable.
---
Inputs: The assertion action and its new literal or variable default.
---
Output: A local expectation with variable and literal locale sources separated.
*/
function updateAssertionDefault(action: LocalizedAssertionAction, value: string | { var: string }): void {
  const current = getLocalizedExpected();
  if (typeof current.default === 'string' && typeof value !== 'string') {
    pendingLiteralLocales = current.locales;
  }
  const locales = typeof value === 'string' && typeof current.default !== 'string' ? pendingLiteralLocales : current.locales;
  updateLocalizedExpected(action, 'expected', createAssertionExpectation(value, locales));
}

/*
Updates the selected assertion's execution behaviour.
---
Inputs: Whether the selected assertion's failure is soft.
---
Output: A replacement assertion step that omits the default hard behaviour.
*/
function updateAssertionSoft(soft: boolean): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  formSteps.value = updateCaseAssertionSoft(formSteps.value, stepIndex.value, soft);
}

/*
Applies the local Step-page form to its owning case draft.
---
Inputs: The locally edited full step list.
---
Output: One persisted case-step update.
*/
async function applyStepForm(applyDescription = false): Promise<void> {
  await nextTick();
  pendingLiteralLocales = undefined;
  if (applyDescription && typeof selectedStep.value === 'object' && selectedStep.value !== null) {
    const step = { ...selectedStep.value } as Record<string, unknown>;
    if (formDescription.value.trim() === '') {
      delete step.description;
      formDescription.value = '';
    } else {
      step.description = formDescription.value;
    }
    formSteps.value[stepIndex.value] = step;
  }
  emit('update:steps', props.casePath, copyStepValues(formSteps.value) as unknown[]);
  showAppliedChanges();
}

/*
Opens the locale-override dialog for a localized assertion type.
---
Inputs: The assertion action and an optional existing override.
---
Output: A dialog state for adding or editing an override.
*/
function openLocaleOverride(action: LocalizedAssertionAction, target: LocalizedExpectedTarget = 'expected', override?: { locale: string; value: string }): void {
  localeDialog.value = { action, target, ...(override === undefined ? { locale: '', value: '' } : { ...override, originalLocale: override.locale }) };
}

/*
Saves the locale override being edited by the shared dialog.
---
Inputs: The current locale-dialog state.
---
Output: An updated localized assertion expected-value structure.
*/
function saveLocaleOverride(): void {
  if (localeDialog.value === undefined) {
    return;
  }
  const current = getLocalizedExpected(localeDialog.value.target);
  const locales = { ...current.locales, [localeDialog.value.locale]: localeDialog.value.value };
  if (localeDialog.value.originalLocale !== undefined && localeDialog.value.originalLocale !== localeDialog.value.locale) {
    delete locales[localeDialog.value.originalLocale];
  }
  updateLocalizedExpected(localeDialog.value.action, localeDialog.value.target, {
    default: current.default,
    locales,
  });
}

/*
Resets the locale-override dialog to an empty override.
---
Inputs: The current locale-dialog state.
---
Output: Empty locale and value fields for the same assertion type.
*/
function resetLocaleOverride(): void {
  if (localeDialog.value === undefined) {
    return;
  }
  localeDialog.value = { ...localeDialog.value, locale: '', value: '' };
}

/*
Requests confirmation before removing one locale override from a localized assertion.
---
Inputs: The assertion action and its override to remove.
---
Output: A pending destructive-action request.
*/
function requestLocaleOverrideRemoval(action: LocalizedAssertionAction, target: LocalizedExpectedTarget = 'expected', override: { locale: string; value: string }): void {
  pendingLocaleOverrideRemoval.value = { action, target, override };
}

/*
Removes the locale override that the author confirmed.
---
Inputs: The pending locale-override removal request.
---
Output: An updated localized assertion without that override.
*/
function confirmLocaleOverrideRemoval(): void {
  if (pendingLocaleOverrideRemoval.value === undefined) {
    return;
  }
  const { action, target, override } = pendingLocaleOverrideRemoval.value;
  const current = getLocalizedExpected(target);
  const locales = { ...current.locales };
  delete locales[override.locale];
  updateLocalizedExpected(action, target, { default: current.default, locales });
  pendingLocaleOverrideRemoval.value = undefined;
}

/*
Formats a schema action identifier for the Step-page heading.
---
Inputs: An optional action identifier from a selected step.
---
Output: A readable action name.
*/
function formatActionName(action: string | undefined): string {
  if (action === 'sharedSteps') {
    return t('editor.sharedSteps');
  }
  return action === undefined ? 'Step' : action.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase());
}
</script>

<template>
  <h1
    v-if="routeName === 'step'"
    class="h2"
  >{{ stepIndex + 1 }}. {{ formatActionName((selectedStep as { action?: string } | undefined)?.action) }}</h1>
  <NavigateStepPage
    v-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'navigate'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :plan-locale="props.planLocale"
    :protocol="(selectedStep as { protocol?: 'http://' | 'https://' } | undefined)?.protocol ?? 'https://'"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    :url="(selectedStep as { url?: string | { var: string } } | undefined)?.url ?? ''"
    :variables="props.planVariables"
    @save="applyStepForm"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:timeout="updateTimeout"
    @update:protocol="updateNavigateProtocol"
    @update:url="updateNavigateUrl"
  />
  <section
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'sharedSteps'"
    aria-labelledby="shared-reference-page-heading"
  >
    <h2
      id="shared-reference-page-heading"
      class="h3"
    >{{ t('editor.sharedStepsGroup') }}</h2>
    <template v-if="props.editing && editorFeatures.sharedSteps">
      <label
        class="form-label"
        for="shared-reference-page-id"
      >{{ t('editor.sharedStepsGroup') }}</label>
      <select
        id="shared-reference-page-id"
        class="form-select"
        :value="(selectedStep as { id?: string }).id"
        @change="updateSharedReference(($event.target as HTMLSelectElement).value)"
      >
        <option
          v-if="!Object.hasOwn(props.sharedGroups ?? {}, (selectedStep as { id?: string }).id ?? '')"
          :value="(selectedStep as { id?: string }).id"
        >{{ (selectedStep as { id?: string }).id }}</option>
        <option
          v-for="id in Object.keys(props.sharedGroups ?? {}).sort((left, right) => left.localeCompare(right))"
          :key="id"
          :value="id"
        >{{ id }}</option>
      </select>
      <StepDescription
        :editing="true"
      />
      <button
        class="btn btn-primary mt-3 d-block"
        type="button"
        :disabled="!hasUnappliedChanges || !Object.hasOwn(props.sharedGroups ?? {}, (selectedStep as { id?: string }).id ?? '')"
        @click="applyStepForm(true)"
      >{{ t('editor.apply') }}</button>
    </template>
    <p v-else>
      {{ (selectedStep as { id?: string }).id }}
      <HiddenFeatureWarning
        v-if="!editorFeatures.sharedSteps"
        feature="sharedSteps"
      />
    </p>
    <dl
      v-if="!props.editing && stepDescription"
      class="mb-0"
    >
      <StepDescription
        :editing="false"
      />
    </dl>
    <p
      v-if="!Object.hasOwn(props.sharedGroups ?? {}, (selectedStep as { id?: string }).id ?? '')"
      class="text-danger mt-2"
    >{{ t('editor.sharedReferenceMissing', { id: (selectedStep as { id?: string }).id }) }}</p>
    <StepReferences
      v-if="sharedPreviewDrafts !== undefined"
      :case-drafts="sharedPreviewDrafts"
      :case-index="props.caseIndex"
      :editing="false"
      :plan-locale="props.planLocale"
      :plan-variables="props.planVariables"
      :preview="true"
      selected-path="preview"
    />
  </section>
  <section
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'retryCheckpoint'"
  >
    <h2
      class="h3"
    >{{ t('editor.defaultTab') }}</h2>
    <template
      v-if="props.editing"
    >
      <StepDescription
        :editing="true"
      />
      <button
        class="btn btn-primary mt-3 d-block"
        type="button"
        :disabled="!hasUnappliedChanges"
        @click="applyStepForm(true)"
      >{{ t('editor.apply') }}</button>
    </template>
    <dl
      v-else
      class="mb-0"
    >
      <StepDescription
        :editing="false"
      />
    </dl>
  </section>
  <ClickStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'click'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :scroll-into-view="(selectedStep as { scrollIntoView?: unknown } | undefined)?.scrollIntoView !== false"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    @save="applyStepForm"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:locator="updateClickLocator"
    @update:scroll-into-view="updateScrollIntoView"
    @update:timeout="updateTimeout"
  />
  <TypeStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'type'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :scroll-into-view="(selectedStep as { scrollIntoView?: unknown } | undefined)?.scrollIntoView !== false"
    :text="(selectedStep as { text?: string | { var: string } } | undefined)?.text ?? ''"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    @save="applyStepForm"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:locator="updateTypeStep({ locator: $event })"
    @update:scroll-into-view="updateScrollIntoView"
    @update:text="updateTypeStep({ text: $event })"
    @update:timeout="updateTimeout"
  />
  <FillStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'fill'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :scroll-into-view="(selectedStep as { scrollIntoView?: unknown } | undefined)?.scrollIntoView !== false"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    :value="(selectedStep as { value?: string | { var: string } } | undefined)?.value ?? ''"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @save="applyStepForm"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:locator="updateFillStep({ locator: $event })"
    @update:scroll-into-view="updateScrollIntoView"
    @update:timeout="updateTimeout"
    @update:value="updateFillStep({ value: $event })"
  />
  <SelectOptionStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'selectOption'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :label="(selectedStep as { label?: string | { var: string } } | undefined)?.label"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :scroll-into-view="(selectedStep as { scrollIntoView?: unknown } | undefined)?.scrollIntoView !== false"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    :value="(selectedStep as { value?: string | { var: string } } | undefined)?.value"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @save="applyStepForm"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:locator="updateSelectOptionStep({ locator: $event })"
    @update:scroll-into-view="updateScrollIntoView"
    @update:selection="updateSelectOptionStep($event)"
    @update:timeout="updateTimeout"
  />
  <AssertTextStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'assertText'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :expected="(selectedStep as { expected?: { default?: string | { var: string } } } | undefined)?.expected?.default ?? ''"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    :overrides="Object.entries((selectedStep as { expected?: { locales?: Record<string, string> } } | undefined)?.expected?.locales ?? {}).map(([locale, value]) => ({ locale, value }))"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :soft="(selectedStep as { soft?: unknown } | undefined)?.soft === true"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    @add:override="openLocaleOverride('assertText')"
    @save="applyStepForm"
    @edit:override="openLocaleOverride('assertText', 'expected', $event)"
    @remove:override="requestLocaleOverrideRemoval('assertText', 'expected', $event)"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:expected="updateAssertionDefault('assertText', $event)"
    @update:locator="updateAssertTextStep({ locator: $event })"
    @update:soft="updateAssertionSoft($event)"
    @update:timeout="updateTimeout"
  />
  <AssertHtmlStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'assertHtml'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :expected="(selectedStep as { expected?: { default?: string | { var: string } } } | undefined)?.expected?.default ?? ''"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    :overrides="Object.entries((selectedStep as { expected?: { locales?: Record<string, string> } } | undefined)?.expected?.locales ?? {}).map(([locale, value]) => ({ locale, value }))"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :soft="(selectedStep as { soft?: unknown } | undefined)?.soft === true"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    @add:override="openLocaleOverride('assertHtml')"
    @save="applyStepForm"
    @edit:override="openLocaleOverride('assertHtml', 'expected', $event)"
    @remove:override="requestLocaleOverrideRemoval('assertHtml', 'expected', $event)"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:expected="updateAssertionDefault('assertHtml', $event)"
    @update:locator="updateAssertHtmlStep({ locator: $event })"
    @update:soft="updateAssertionSoft($event)"
    @update:timeout="updateTimeout"
  />
  <AssertValueStepPage
    v-else-if="routeName === 'step' && (selectedStep as { action?: string } | undefined)?.action === 'assertValue'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :associated-label="(selectedStep as { associatedLabel?: { default?: string | { var: string }; locales?: Record<string, string> } } | undefined)?.associatedLabel"
    :associated-label-overrides="Object.entries((selectedStep as { associatedLabel?: { locales?: Record<string, string> } } | undefined)?.associatedLabel?.locales ?? {}).map(([locale, value]) => ({ locale, value }))"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    :expected="(selectedStep as { expected?: { default?: string | { var: string } } } | undefined)?.expected?.default ?? ''"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :name="(selectedStep as { locator?: { name?: string } } | undefined)?.locator?.name ?? ''"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    :overrides="Object.entries((selectedStep as { expected?: { locales?: Record<string, string> } } | undefined)?.expected?.locales ?? {}).map(([locale, value]) => ({ locale, value }))"
    :role="(selectedStep as { locator?: { role?: string } } | undefined)?.locator?.role ?? ''"
    :soft="(selectedStep as { soft?: unknown } | undefined)?.soft === true"
    :timeout="typeof selectedStep === 'object' && selectedStep !== null ? (selectedStep as { timeout?: unknown }).timeout : undefined"
    @add:associated-label-override="openLocaleOverride('assertValue', 'associatedLabel')"
    @add:override="openLocaleOverride('assertValue')"
    @save="applyStepForm"
    @edit:associated-label-override="openLocaleOverride('assertValue', 'associatedLabel', $event)"
    @edit:override="openLocaleOverride('assertValue', 'expected', $event)"
    @remove:associated-label-override="requestLocaleOverrideRemoval('assertValue', 'associatedLabel', $event)"
    @remove:override="requestLocaleOverrideRemoval('assertValue', 'expected', $event)"
    @update:after="updateStepWaitList('after', $event)"
    @update:associated-label="updateAssertValueStep({ associatedLabel: $event })"
    @update:before="updateStepWaitList('before', $event)"
    @update:expected="updateAssertionDefault('assertValue', $event)"
    @update:locator="updateAssertValueStep({ locator: $event })"
    @update:soft="updateAssertionSoft($event)"
    @update:timeout="updateTimeout"
  />
  <WaitPage
    v-else-if="routeName === 'wait'"
    :after="Array.isArray((selectedStep as { after?: unknown[] } | undefined)?.after) ? (selectedStep as { after: unknown[] }).after : []"
    :before="Array.isArray((selectedStep as { before?: unknown[] } | undefined)?.before) ? (selectedStep as { before: unknown[] }).before : []"
    :editing="props.editing"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
  />
  <LocaleOverrideDialog
    v-if="localeDialog"
    :locale="localeDialog.locale"
    :unavailable-locales="unavailableLocales"
    :value="localeDialog.value"
    :value-label="localeDialog.target === 'associatedLabel' ? t('editor.expectedLabel') : t('editor.expectedText')"
    :value-validation-message="localeDialog.target === 'associatedLabel' ? t('editor.expectedLabelRequired') : t('editor.expectedTextRequired')"
    @close="localeDialog = undefined"
    @reset="resetLocaleOverride"
    @save="saveLocaleOverride"
    @update:locale="localeDialog.locale = $event"
    @update:value="localeDialog.value = $event"
  />
  <ConfirmationModal
    v-if="pendingPanelSwitch"
    :cancel-label="t('editor.cancel')"
    :confirm-label="t('editor.discardLocalEdits')"
    :message="t('editor.discardUnappliedChangesConfirmation')"
    :title="t('editor.confirmationTitle')"
    @cancel="pendingPanelSwitch = undefined"
    @confirm="discardDescriptionAndSwitch"
  />
  <ConfirmationModal
    v-if="pendingLocaleOverrideRemoval"
    :cancel-label="t('editor.cancel')"
    :confirm-label="t('editor.remove')"
    :message="t('editor.removeLocaleOverrideConfirmation', { locale: pendingLocaleOverrideRemoval.override.locale })"
    :title="t('editor.confirmationTitle')"
    @cancel="pendingLocaleOverrideRemoval = undefined"
    @confirm="confirmLocaleOverrideRemoval"
  />
  <ConfirmationModal
    v-if="pendingNavigation"
    :cancel-label="t('editor.cancel')"
    :confirm-label="t('editor.discardLocalEdits')"
    :message="t('editor.discardUnappliedChangesConfirmation')"
    :title="t('editor.confirmationTitle')"
    @cancel="pendingNavigation = undefined"
    @confirm="discardUnappliedChanges"
  />
  <CaseDetails
    v-if="!['navigate', 'click', 'type', 'fill', 'selectOption', 'assertText', 'assertHtml', 'assertValue', 'sharedSteps', 'retryCheckpoint'].includes((selectedStep as { action?: string } | undefined)?.action ?? '')"
    :case-count="props.caseCount"
    :case-drafts="props.caseDrafts"
    :case-index="props.caseIndex"
    :case-path="props.casePath"
    :editing="props.editing"
    :expanded="true"
    :framed="false"
    :plan-accessibility="props.planAccessibility"
    :plan-browser="props.planBrowser"
    :plan-locale="props.planLocale"
    :plan-timeout="props.planTimeout"
    @edit-reference="() => undefined"
    @move-reference="() => undefined"
    @remove-reference="() => undefined"
    @select-reference="() => undefined"
    @update:accessibility="() => undefined"
    @update:browser="() => undefined"
    @update:case-id="() => undefined"
    @update:timeout="() => undefined"
  />
  <div
    v-if="routeName === 'step'"
    class="mt-4"
  >
    <RouterLink
      :to="props.sharedStepsId === undefined ? { name: 'case', params: { cardIndex: props.caseIndex } } : { name: 'shared-steps', params: { sharedStepsId: props.sharedStepsId } }"
      class="btn btn-outline-secondary"
    ><i class="fa-solid fa-arrow-turn-down-left" aria-hidden="true"></i> {{ t('editor.return') }}</RouterLink>
  </div>
</template>
