<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, toRaw, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import { updateCaseAssertionSoft, updateCaseInteractionScrollIntoView, updateCaseStepTimeout, updateCaseStepWaitList, type AccessibilitySettingsDraft, type CaseDraft, type PlanBrowserSettingsDraft, type VariableDefinitionDraft } from '../../../services/planDraftService';
import CaseDetails from '../../cases/details/CaseDetails.vue';
import NavigateStepPage from '../action/pages/NavigateStepPage.vue';
import ClickStepPage from '../action/pages/ClickStepPage.vue';
import ClickLocatorPage from '../action/pages/ClickLocatorPage.vue';
import TypeStepPage from '../action/pages/TypeStepPage.vue';
import TypeLocatorPage from '../action/pages/TypeLocatorPage.vue';
import FillStepPage from '../action/pages/FillStepPage.vue';
import FillLocatorPage from '../action/pages/FillLocatorPage.vue';
import SelectOptionStepPage from '../action/pages/SelectOptionStepPage.vue';
import SelectOptionLocatorPage from '../action/pages/SelectOptionLocatorPage.vue';
import AssertTextStepPage from '../assert/pages/AssertTextStepPage.vue';
import AssertTextLocatorPage from '../assert/pages/AssertTextLocatorPage.vue';
import AssertHtmlLocatorPage from '../assert/pages/AssertHtmlLocatorPage.vue';
import AssertValueLocatorPage from '../assert/pages/AssertValueLocatorPage.vue';
import AssertHtmlStepPage from '../assert/pages/AssertHtmlStepPage.vue';
import AssertValueStepPage from '../assert/pages/AssertValueStepPage.vue';
import LocaleOverrideDialog from '../assert/dialogs/LocaleOverrideDialog.vue';
import ConfirmationModal from '../../controls/dialogs/ConfirmationModal.vue';
import WaitPage from '../../waits/pages/WaitPage.vue';
import { showAppliedChanges } from '../../../modules/feedback/applyFeedback';
import { hasUnsupportedInnerTextCondition } from '../../../services/locatorConditionService';
import { updateStepLocaleOverride, type StepLocaleOverrideChange } from '../../../services/stepLocaleOverrideService';
import StepDescriptionInput from '../controls/StepDescriptionInput.vue';
import StepNameInput from '../controls/StepNameInput.vue';
import SharedStepsReferencePage from '../../sharedSteps/pages/SharedStepsReferencePage.vue';
import { isSharedStepsReferenceDraft, type SharedStepsReferenceDraft } from '../../sharedSteps/models/sharedStepsReferenceDraft';
import { isRetryCheckpointStepDraft } from '../models/retryCheckpointStepDraft';
import { isFillStepDraft, type FillStepDraft } from '../action/models/fillStepDraft';
import { isTypeStepDraft, type TypeStepDraft } from '../action/models/typeStepDraft';
import { isClickStepDraft, type ClickStepDraft } from '../action/models/clickStepDraft';
import { isNavigateStepDraft, type NavigateStepDraft } from '../action/models/navigateStepDraft';
import { isAssertTextStepDraft, type AssertTextStepDraft } from '../assert/models/assertTextStepDraft';
import { isAssertValueStepDraft, type AssertValueStepDraft } from '../assert/models/assertValueStepDraft';
import { isAssertHtmlStepDraft, type AssertHtmlStepDraft } from '../assert/models/assertHtmlStepDraft';
import { isSelectOptionStepDraft, type SelectOptionStepDraft } from '../action/models/selectOptionStepDraft';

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
  () => route.name === 'shared-step' ? 'step' : route.name === 'shared-step-locator' ? 'step-locator' : route.name === 'shared-wait' ? 'wait' : route.name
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
Identifies the current Step's accordion state within the active plan.
---
Inputs: The Case or shared-step group and Step index.
---
Output: A key shared by the Step and its nested routes.
*/
const stepPanelKey = computed(
  () => JSON.stringify([props.sharedStepsId === undefined ? 'case' : 'shared', props.sharedStepsId ?? props.casePath, stepIndex.value])
);
provide('stagehandStepPanelKey', stepPanelKey);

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

/*
Checks whether the saved associated label can own literal locales.
---
Inputs: The saved Step addressed by the current route.
---
Output: Whether its associated label has an applied literal default.
*/
const savedAssociatedLabelLiteral = computed(
  () => {
    const step = selectedCase.value?.steps[stepIndex.value];
    if (typeof step !== 'object' || step === null || !('associatedLabel' in step)) return false;
    const label = step.associatedLabel;
    return typeof label === 'object' && label !== null && 'default' in label && typeof label.default === 'string';
  }
);
const formSteps = ref<unknown[]>([]);
const formDescription = ref('');
const formName = ref('');
const nestedFormDirty = ref(false);
provide('stagehandSetNestedFormDirty', (dirty: boolean) => { nestedFormDirty.value = dirty; });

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

/*
Reads the Plan's configured time zone for clock-time Wait forms.
---
Inputs: The Plan browser settings.
---
Output: The configured Plan time zone, when present.
*/
const planTimeZone = computed(
  () => props.planBrowser?.timeZone
);

provide('stagehandPlanTimeZone', planTimeZone);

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
type LocalizedExpectation = { default: string; locales?: Record<string, string> };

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
  formSteps.value = steps === undefined ? [] : copyStepValues(steps) as unknown[];
}, { immediate: true });

watch(() => [props.casePath, stepIndex.value], () => {
  const step = selectedStep.value as { description?: unknown; name?: unknown } | undefined;
  formDescription.value = typeof step?.description === 'string' ? step.description : '';
  formName.value = typeof step?.name === 'string' ? step.name : '';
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
  () => nestedFormDirty.value || JSON.stringify(copyStepValues(formSteps.value)) !== JSON.stringify(copyStepValues(props.caseDrafts[props.casePath]?.steps ?? [])) || formDescription.value !== ((props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { description?: string } | undefined)?.description ?? '') || formName.value !== ((props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { name?: string } | undefined)?.name ?? '')
);

/*
Requests a panel change while protecting unapplied Step edits.
---
Inputs: A callback that selects the requested panel.
---
Output: An immediate switch or a pending discard confirmation.
*/
function requestStepPanelChange(changePanel: () => void): void {
  const saved = (props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { description?: string } | undefined)?.description ?? '';
  const savedName = (props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { name?: string } | undefined)?.name ?? '';
  if (formDescription.value !== saved || formName.value !== savedName || JSON.stringify(copyStepValues(formSteps.value)) !== JSON.stringify(copyStepValues(props.caseDrafts[props.casePath]?.steps ?? []))) {
    pendingPanelSwitch.value = changePanel;
    return;
  }
  changePanel();
}
provide('stagehandRequestStepPanelChange', requestStepPanelChange);

/*
Discards unapplied Step edits before changing panels.
---
Inputs: The pending panel change and saved description.
---
Output: The requested panel is selected with the saved Step and description.
*/
function discardDescriptionAndSwitch(): void {
  const changePanel = pendingPanelSwitch.value;
  pendingPanelSwitch.value = undefined;
  formDescription.value = (props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { description?: string } | undefined)?.description ?? '';
  formName.value = (props.caseDrafts[props.casePath]?.steps[stepIndex.value] as { name?: string } | undefined)?.name ?? '';
  formSteps.value = copyStepValues(props.caseDrafts[props.casePath]?.steps ?? []) as unknown[];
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
Updates the selected Navigate draft from its dedicated page.
---
Inputs: A replacement Navigate Step draft.
---
Output: A replacement step list for the selected case.
*/
function updateNavigateStep(step: NavigateStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates the local shared-group reference without changing the saved Case.
---
Inputs: A replacement shared-step reference draft.
---
Output: A local step draft that can be applied explicitly.
*/
function updateSharedReference(step: SharedStepsReferenceDraft): void {
  if (typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates the selected Click draft from its dedicated page.
---
Inputs: A replacement Click Step draft.
---
Output: A replacement step list for the selected case.
*/
function updateClickStep(step: ClickStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates selected Type fields from its dedicated page.
---
Inputs: A replacement for the selected Type step draft.
---
Output: A replacement step list for the selected case.
*/
function updateTypeStep(step: TypeStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates selected Fill fields from its dedicated page.
---
Inputs: A replacement for the selected Fill step draft.
---
Output: A replacement step list for the selected case.
*/
function updateFillStep(step: FillStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates selected Select option fields from its dedicated page.
---
Inputs: A partial replacement for the selected Select option step.
---
Output: A replacement step list for the selected case.
*/
function updateSelectOptionStep(step: SelectOptionStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates selected Assert text fields from its dedicated page.
---
Inputs: A replacement Assert text draft.
---
Output: A replacement step list for the selected case.
*/
function updateAssertTextStep(step: AssertTextStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates selected Assert HTML fields from its dedicated page.
---
Inputs: A replacement Assert HTML draft.
---
Output: A replacement step list for the selected case.
*/
function updateAssertHtmlStep(step: AssertHtmlStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
  formSteps.value = steps;
}

/*
Updates selected Assert value fields from its dedicated page.
---
Inputs: A replacement Assert value draft.
---
Output: A replacement step list for the selected case.
*/
function updateAssertValueStep(step: AssertValueStepDraft): void {
  if (selectedCase.value === undefined || typeof selectedStep.value !== 'object' || selectedStep.value === null) {
    return;
  }
  const steps = [...formSteps.value];
  steps[stepIndex.value] = step;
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
  if (typeof expected !== 'object' || expected === null || !('default' in expected) || typeof expected.default !== 'string') {
    return { default: '' };
  }
  const locales = 'locales' in expected && typeof expected.locales === 'object' && expected.locales !== null ? expected.locales as Record<string, string> : undefined;
  return { default: expected.default, locales };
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
async function applyStepForm(): Promise<void> {
  await nextTick();
  emit('update:steps', props.casePath, copyStepValues(formSteps.value) as unknown[]);
  showAppliedChanges();
}

/*
Applies the Step name and description while preserving other local form edits.
---
Inputs: The local name and description and the saved and edited Step lists.
---
Output: Saved Step details and any other edits kept local.
*/
async function applyStepDescription(): Promise<void> {
  const savedSteps = copyStepValues(props.caseDrafts[props.casePath]?.steps ?? []) as unknown[];
  const localSteps = copyStepValues(formSteps.value) as unknown[];
  const saved = savedSteps[stepIndex.value];
  const local = localSteps[stepIndex.value];
  if (!formName.value.trim() || !formDescription.value.trim() || typeof saved !== 'object' || saved === null || typeof local !== 'object' || local === null) {
    return;
  }
  savedSteps[stepIndex.value] = { ...saved, name: formName.value, description: formDescription.value };
  localSteps[stepIndex.value] = { ...local, name: formName.value, description: formDescription.value };
  emit('update:steps', props.casePath, savedSteps);
  await nextTick();
  formSteps.value = localSteps;
  showAppliedChanges();
}

/*
Applies a locator without saving other unapplied Step edits.
---
Inputs: The validated replacement locator.
---
Output: An updated saved Step and local draft.
*/
async function applyStepLocator(locator: Record<string, string>): Promise<void> {
  const savedSteps = copyStepValues(props.caseDrafts[props.casePath]?.steps ?? []) as unknown[];
  const localSteps = copyStepValues(formSteps.value) as unknown[];
  const saved = savedSteps[stepIndex.value];
  const local = localSteps[stepIndex.value];
  if (typeof saved !== 'object' || saved === null || typeof local !== 'object' || local === null) return;
  savedSteps[stepIndex.value] = { ...saved, locator };
  localSteps[stepIndex.value] = { ...local, locator };
  emit('update:steps', props.casePath, savedSteps);
  await nextTick();
  formSteps.value = localSteps;
  showAppliedChanges();
}

/*
Saves one assertion locale without applying unrelated Step edits.
---
Inputs: The assertion action and requested locale change.
---
Output: Updated saved and local Steps with their other fields preserved.
*/
async function applyStepLocaleOverride(action: LocalizedAssertionAction, change: StepLocaleOverrideChange): Promise<void> {
  const savedSteps = copyStepValues(props.caseDrafts[props.casePath]?.steps ?? []) as unknown[];
  const localSteps = copyStepValues(formSteps.value) as unknown[];
  const saved = savedSteps[stepIndex.value];
  const local = localSteps[stepIndex.value];
  if (typeof saved !== 'object' || saved === null || !('action' in saved) || saved.action !== action || typeof local !== 'object' || local === null || !('action' in local) || local.action !== action) return;
  const updatedSaved = updateStepLocaleOverride(saved, change);
  const updatedLocal = updateStepLocaleOverride(local, change);
  if (updatedSaved === undefined || updatedLocal === undefined) return;
  savedSteps[stepIndex.value] = updatedSaved;
  localSteps[stepIndex.value] = updatedLocal;
  emit('update:steps', props.casePath, savedSteps);
  await nextTick();
  formSteps.value = localSteps;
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
async function saveLocaleOverride(): Promise<void> {
  if (localeDialog.value === undefined) {
    return;
  }
  const { action, target, locale, value, originalLocale } = localeDialog.value;
  await applyStepLocaleOverride(action, { target, locale, value, originalLocale });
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
async function confirmLocaleOverrideRemoval(): Promise<void> {
  if (pendingLocaleOverrideRemoval.value === undefined) {
    return;
  }
  const { action, target, override } = pendingLocaleOverrideRemoval.value;
  pendingLocaleOverrideRemoval.value = undefined;
  await applyStepLocaleOverride(action, { target, locale: override.locale });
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
  <section
    v-if="routeName === 'step' && selectedStep !== undefined"
    class="mb-4"
  >
    <template
      v-if="props.editing"
    >
      <StepNameInput
        v-model="formName"
        id="step-name"
      />
      <StepDescriptionInput
        v-model="stepDescription"
        id="step-description"
      />
      <button
        class="btn btn-primary"
        type="button"
        :aria-label="t('editor.applyStepDetails')"
        :disabled="!formName.trim() || !formDescription.trim()"
        @click="applyStepDescription"
      >{{ t('editor.apply') }}</button>
    </template>
    <dl
      v-else
    >
      <dt>{{ t('editor.name') }}</dt>
      <dd>{{ formName }}</dd>
      <dt>{{ t('editor.description') }}</dt>
      <dd
        style="white-space: pre-wrap"
      >{{ formDescription }}</dd>
    </dl>
  </section>
  <section
    v-if="routeName === 'step' && hasUnsupportedInnerTextCondition(selectedStep)"
    class="alert alert-info"
    role="status"
  >
    <p>{{ t('editor.innerTextReadOnly') }}</p>
    <pre
      class="mb-0 text-break"
    >{{ JSON.stringify((selectedStep as { locator?: unknown }).locator, null, 2) }}</pre>
  </section>
  <NavigateStepPage
    v-else-if="routeName === 'step' && isNavigateStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :plan-locale="props.planLocale"
    :step="selectedStep"
    :variables="props.planVariables"
    @save="applyStepForm"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:timeout="updateTimeout"
    @update:step="updateNavigateStep"
  />
  <SharedStepsReferencePage
    v-else-if="routeName === 'step' && isSharedStepsReferenceDraft(selectedStep)"
    :step="selectedStep"
    :editing="props.editing"
    :has-unapplied-changes="hasUnappliedChanges"
    :shared-groups="props.sharedGroups"
    :preview-drafts="sharedPreviewDrafts"
    :case-index="props.caseIndex"
    :plan-locale="props.planLocale"
    :plan-variables="props.planVariables"
    @apply="applyStepForm()"
    @update:step="updateSharedReference"
  />
  <template
    v-else-if="routeName === 'step' && isRetryCheckpointStepDraft(selectedStep)"
  ></template>
  <ClickStepPage
    v-else-if="routeName === 'step' && isClickStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:scroll-into-view="updateScrollIntoView"
    @update:timeout="updateTimeout"
  />
  <ClickLocatorPage
    v-else-if="routeName === 'step-locator' && isClickStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateClickStep"
  />
  <TypeStepPage
    v-else-if="routeName === 'step' && isTypeStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:step="updateTypeStep"
    @update:scroll-into-view="updateScrollIntoView"
    @update:timeout="updateTimeout"
  />
  <TypeLocatorPage
    v-else-if="routeName === 'step-locator' && isTypeStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateTypeStep"
  />
  <FillStepPage
    v-else-if="routeName === 'step' && isFillStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:step="updateFillStep"
    @update:scroll-into-view="updateScrollIntoView"
    @update:timeout="updateTimeout"
  />
  <FillLocatorPage
    v-else-if="routeName === 'step-locator' && isFillStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateFillStep"
  />
  <SelectOptionStepPage
    v-else-if="routeName === 'step' && isSelectOptionStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:step="updateSelectOptionStep"
    @update:scroll-into-view="updateScrollIntoView"
    @update:timeout="updateTimeout"
  />
  <SelectOptionLocatorPage
    v-else-if="routeName === 'step-locator' && isSelectOptionStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateSelectOptionStep"
  />
  <AssertTextLocatorPage
    v-else-if="routeName === 'step-locator' && isAssertTextStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateAssertTextStep"
  />
  <AssertHtmlLocatorPage
    v-else-if="routeName === 'step-locator' && isAssertHtmlStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateAssertHtmlStep"
  />
  <AssertValueLocatorPage
    v-else-if="routeName === 'step-locator' && isAssertValueStepDraft(selectedStep)"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :step="selectedStep"
    @save="applyStepForm"
    @update:step="updateAssertValueStep"
  />
  <AssertTextStepPage
    v-else-if="routeName === 'step' && isAssertTextStepDraft(selectedStep)"
    :editing="props.editing"
    :step="selectedStep"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @add:override="openLocaleOverride('assertText')"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @edit:override="openLocaleOverride('assertText', 'expected', $event)"
    @remove:override="requestLocaleOverrideRemoval('assertText', 'expected', $event)"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:step="updateAssertTextStep"
    @update:soft="updateAssertionSoft($event)"
    @update:timeout="updateTimeout"
  />
  <AssertHtmlStepPage
    v-else-if="routeName === 'step' && isAssertHtmlStepDraft(selectedStep)"
    :editing="props.editing"
    :step="selectedStep"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :plan-locale="props.planLocale"
    :variables="props.planVariables"
    @add:override="openLocaleOverride('assertHtml')"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @edit:override="openLocaleOverride('assertHtml', 'expected', $event)"
    @remove:override="requestLocaleOverrideRemoval('assertHtml', 'expected', $event)"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:step="updateAssertHtmlStep"
    @update:soft="updateAssertionSoft($event)"
    @update:timeout="updateTimeout"
  />
  <AssertValueStepPage
    v-else-if="routeName === 'step' && isAssertValueStepDraft(selectedStep)"
    :step="selectedStep"
    :editing="props.editing"
    :index="stepIndex"
    :inherited-timeout="effectiveCaseTimeout"
    :plan-locale="props.planLocale"
    :saved-associated-label-literal="savedAssociatedLabelLiteral"
    :variables="props.planVariables"
    @add:associated-label-override="openLocaleOverride('assertValue', 'associatedLabel')"
    @add:override="openLocaleOverride('assertValue')"
    @save="applyStepForm"
    @save:locator="applyStepLocator"
    @edit:associated-label-override="openLocaleOverride('assertValue', 'associatedLabel', $event)"
    @edit:override="openLocaleOverride('assertValue', 'expected', $event)"
    @remove:associated-label-override="requestLocaleOverrideRemoval('assertValue', 'associatedLabel', $event)"
    @remove:override="requestLocaleOverrideRemoval('assertValue', 'expected', $event)"
    @update:after="updateStepWaitList('after', $event)"
    @update:before="updateStepWaitList('before', $event)"
    @update:step="updateAssertValueStep"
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
    allow-variable-tokens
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
    :shared-groups="props.sharedGroups"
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
    v-if="routeName === 'step' || routeName === 'step-locator'"
    class="mt-4"
  >
    <RouterLink
      :to="props.sharedStepsId === undefined ? { name: 'case', params: { cardIndex: props.caseIndex } } : { name: 'shared-steps', params: { sharedStepsId: props.sharedStepsId } }"
      class="btn btn-outline-secondary"
    ><i class="fa-solid fa-arrow-turn-down-left" aria-hidden="true"></i> {{ t('editor.return') }}</RouterLink>
  </div>
</template>
