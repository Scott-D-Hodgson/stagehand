<script setup lang="ts">
import { computed, nextTick, provide, ref, toRaw, watch, type Component, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import { parseVariableTemplate, resolveVariable, validateCase, type AssertHtmlStep, type AssertTextStep, type AssertValueStep, type ClickStep, type FillStep, type NavigateStep, type RetryCheckpointStep, type SelectOptionStep, type SharedStepsReference, type TypeStep, type VariableDefinition } from '@stagehand/plan-schema';
import { editorFeatures } from '../../modules/preferences/featurePreferenceService';
import { readLocatorPreference, saveLocatorPreference, type LocatorPreference } from '../../modules/preferences/locatorPreferenceService';
import { cloneCaseStep, moveCaseStep, updateCaseStepTimeout, type CaseDraft, type VariableDefinitionDraft } from '../../services/planDraftService';
import { getInvalidCaseStepIndexes } from '../../services/validationService';
import { wholeTokenName } from '../../services/tokenValueService';
import { resolveHiddenVariable } from '../../modules/preferences/hiddenVariableService';
import { localDate } from '../../services/dateVariableService';
import ConfirmationModal from '../controls/dialogs/ConfirmationModal.vue';
import AssertHtmlStepDialog from './assert/dialogs/AssertHtmlStepDialog.vue';
import AssertTextStepDialog from './assert/dialogs/AssertTextStepDialog.vue';
import AssertValueStepDialog from './assert/dialogs/AssertValueStepDialog.vue';
import ClickStepDialog from './action/dialogs/ClickStepDialog.vue';
import LocatorChooserDialog from './action/dialogs/LocatorChooserDialog.vue';
import FillStepDialog from './action/dialogs/FillStepDialog.vue';
import LocaleOverrideDialog from './assert/dialogs/LocaleOverrideDialog.vue';
import NavigateStepDialog from './action/dialogs/NavigateStepDialog.vue';
import SelectOptionStepDialog from './action/dialogs/SelectOptionStepDialog.vue';
import StepChooserDialog from './dialogs/StepChooserDialog.vue';
import RetryCheckpointDialog from './dialogs/RetryCheckpointDialog.vue';
import TypeStepDialog from './action/dialogs/TypeStepDialog.vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import AssertHtmlStepDetails from './assert/details/AssertHtmlStepDetails.vue';
import AssertTextStepDetails from './assert/details/AssertTextStepDetails.vue';
import AssertValueStepDetails from './assert/details/AssertValueStepDetails.vue';
import ClickStepDetails from './action/details/ClickStepDetails.vue';
import FillStepDetails from './action/details/FillStepDetails.vue';
import NavigateStepDetails from './action/details/NavigateStepDetails.vue';
import SelectOptionStepDetails from './action/details/SelectOptionStepDetails.vue';
import TypeStepCard from './action/details/TypeStepCard.vue';
import SharedStepsReferenceDialog from '../sharedSteps/dialogs/SharedStepsReferenceDialog.vue';
import SharedStepsReferenceDetails from '../sharedSteps/details/SharedStepsReferenceDetails.vue';
import RetryCheckpointDetails from './details/RetryCheckpointDetails.vue';
import { isMissingSharedReference } from '../../services/sharedReferenceService';
import { hasUnsupportedInnerTextCondition } from '../../services/locatorConditionService';
import { stepActionIcons, type StepAction } from './step-icons';
import { getSharedStepConversionIssues, type ExtractSharedStepsRequest } from '../../services/sharedStepsService';
import { removeSelectedSteps } from '../../services/stepBulkService';
import ExtractSharedStepsDialog from '../sharedSteps/dialogs/ExtractSharedStepsDialog.vue';
import type { BulkSelectionContext } from './models/bulkSelectionContext';
import BundleIssuesModal from '../plans/dialogs/BundleIssuesModal.vue';

interface LocaleOverride {
  locale: string;
  value: string;
}

const props = defineProps<{
  caseDrafts: Record<string, CaseDraft>;
  caseIndex: number;
  editing: boolean;
  planLocale: string;
  planVariables?: Record<string, VariableDefinitionDraft>;
  selectedPath: string;
  sharedStepsId?: string;
  sharedGroups?: Record<string, unknown[]>;
  preview?: boolean;
  hideHeading?: boolean;
}>();

const emit = defineEmits<{
  'remove:step': [path: string, index: number];
  'update:steps': [path: string, steps: unknown[]];
  'extract:steps': [request: ExtractSharedStepsRequest];
}>();

const { t } = useTranslation();
const route = useRoute();
const router = useRouter();
const quickStepActions: StepAction[] = ['navigate', 'click', 'type', 'fill', 'selectOption', 'assertText', 'assertHtml', 'assertValue', 'retryCheckpoint'];
const checkpointDialogOpen = ref(false);
const bulkSelecting = ref(false);
const selectedBulkSteps = ref<number[]>([]);
const extractionSnapshot = ref<unknown[]>();
const bulkIssues = ref<{ message: string; issues: string[] }>();
const pendingBulkDeletion = ref<{ indexes: number[]; snapshot: string }>();
watch(() => props.editing, (editing) => {
  if (!editing) {
    bulkSelecting.value = false;
    selectedBulkSteps.value = [];
    extractionSnapshot.value = undefined;
    pendingBulkDeletion.value = undefined;
  }
});

/*
Updates the selected Case Steps.
---
Inputs: A toggled Step index.
---
Output: An ordered selection for bulk actions.
*/
function toggleBulkSelection(index: number): void {
  if (selectedCase.value === undefined || index < 0 || index >= selectedCase.value.steps.length) return;
  selectedBulkSteps.value = selectedBulkSteps.value.includes(index) ? selectedBulkSteps.value.filter((item) => item !== index) : [...selectedBulkSteps.value, index].sort((a, b) => a - b);
}

/*
Captures the selected Steps before opening the confirmation form.
---
Inputs: The active Case and selected consecutive indexes.
---
Output: A detached snapshot used to detect concurrent changes.
*/
function openExtraction(): void {
  if (selectedCase.value === undefined || selectedBulkSteps.value.length === 0) return;
  if (conversionIssues.value.length > 0) {
    bulkIssues.value = { message: t('editor.bulkConversionUnavailable'), issues: conversionIssues.value.map((issue) => t(`editor.bulkConversionIssue_${issue}`)) };
    return;
  }
  extractionSnapshot.value = JSON.parse(JSON.stringify(selectedBulkSteps.value.map((index) => selectedCase.value!.steps[index]))) as unknown[];
}

/*
Requests confirmation before deleting the selected Steps.
---
Inputs: The current Case Steps and selected indexes.
---
Output: A snapshot for a safe, confirmed deletion.
*/
function requestBulkDeletion(): void {
  if (selectedCase.value === undefined || selectedBulkSteps.value.length === 0) return;
  pendingBulkDeletion.value = { indexes: [...selectedBulkSteps.value], snapshot: JSON.stringify(selectedCase.value.steps) };
}

/*
Removes confirmed Steps in one Case update when the snapshot still matches.
---
Inputs: The current Case and pending deletion.
---
Output: An updated Step list or an explanation when it changed.
*/
function confirmBulkDeletion(): void {
  const pending = pendingBulkDeletion.value;
  pendingBulkDeletion.value = undefined;
  if (pending === undefined || selectedCase.value === undefined) return;
  const steps = removeSelectedSteps(selectedCase.value.steps, pending.indexes, pending.snapshot);
  if (steps === undefined) {
    bulkIssues.value = { message: t('editor.bulkSelectionChanged'), issues: [] };
    return;
  }
  emit('update:steps', props.selectedPath, steps);
  selectedBulkSteps.value = [];
  bulkSelecting.value = false;
}

/*
Requests an atomic group creation and Case replacement.
---
Inputs: The dialog values and captured selection.
---
Output: One extraction event for the owning bundle.
*/
function confirmExtraction(values: { id: string; description: string; referenceName: string; referenceDescription: string }): void {
  if (extractionSnapshot.value === undefined || selectedBulkSteps.value.length === 0) return;
  emit('extract:steps', { casePath: props.selectedPath, start: selectedBulkSteps.value[0]!, end: selectedBulkSteps.value[selectedBulkSteps.value.length - 1]!, originalSteps: extractionSnapshot.value, ...values });
  extractionSnapshot.value = undefined;
  selectedBulkSteps.value = [];
  bulkSelecting.value = false;
}

/*
Determines the selected case for step-card rendering.
---
Inputs: The case draft collection and selected path.
---
Output: The selected case draft, when present.
*/
const selectedCase = computed(
  () => props.caseDrafts[props.selectedPath]
);

/*
Finds restrictions that apply to converting the current bulk selection.
---
Inputs: The current Case and selected indexes.
---
Output: Reasons the selection cannot form a shared group.
*/
const conversionIssues = computed(
  () => getSharedStepConversionIssues(selectedCase.value?.steps ?? [], selectedBulkSteps.value)
);

/*
Reads an existing Step name for the bulk-selection summary.
---
Inputs: The optional index of the Step being edited.
---
Output: Its name, or undefined for a new Step.
*/
function readStepName(index: number | undefined): string | undefined {
  if (index === undefined) return undefined;
  const step = selectedCase.value?.steps[index];
  return typeof step === 'object' && step !== null && 'name' in step && typeof step.name === 'string' ? step.name : '';
}

/*
Determines which selected-case steps have validation issues.
---
Inputs: The selected case draft.
---
Output: Ordered indexes of invalid steps.
*/
const invalidStepIndexes = computed(
  () => selectedCase.value === undefined ? [] : [...new Set([
    ...getInvalidCaseStepIndexes(selectedCase.value),
    ...selectedCase.value.steps.flatMap((step, index) => isMissingSharedReference(step, props.sharedGroups) ? [index] : []),
  ])]
);

/*
Determines the step cards appropriate to the active route.
---
Inputs: The selected case and current route.
---
Output: All case steps or the routed single step.
*/
const displayedSteps = computed(
  () => {
    if (selectedCase.value === undefined) {
      return [];
    }
    if (props.preview || route.name !== 'step') {
      return selectedCase.value.steps.map((step, index) => ({ index, step }));
    }
    const index = Number(route.params.stepIndex);
    const step = selectedCase.value.steps[index];
    return step === undefined ? [] : [{ index, step }];
  }
);
provide('stagehandStepSummary', computed(() => props.preview || route.name === 'case' || route.name === 'shared-steps'));
provide('stagehandStepPage', computed(() => !props.preview && route.name === 'step'));
provide('stagehandCaseIndex', props.preview || props.sharedStepsId !== undefined ? undefined : props.caseIndex);
provide('stagehandSharedStepsId', props.sharedStepsId);
provide('stagehandVariableContext', computed(() => ({ locale: props.planLocale, planVariables: props.planVariables ?? {}, caseDraft: selectedCase.value })));

/*
Exposes Case bulk-selection controls to each Step card.
---
Inputs: The current selection mode and Case Steps.
---
Output: Selection operations while bulk selection is active.
*/
const bulkSelectionContext = computed<BulkSelectionContext | undefined>(
  () => bulkSelecting.value && props.editing ? {
    isSelected: (index: number) => selectedBulkSteps.value.includes(index),
    toggle: toggleBulkSelection,
  } : undefined
);
provide<ComputedRef<BulkSelectionContext | undefined>>('stagehandStepBulkSelection', bulkSelectionContext);
const pendingStepClone = ref<number>();
const navigateUrl = ref('');
const navigateProtocol = ref<'http://' | 'https://'>('https://');
const navigateDialogOpen = ref(false);
const clickDialogOpen = ref(false);
const locatorChooserOpen = ref(false);
const pendingLocatorAction = ref<StepAction | undefined>();
const assertTextDialogOpen = ref(false);
const assertHtmlDialogOpen = ref(false);
const assertValueDialogOpen = ref(false);
const fillDialogOpen = ref(false);
const selectOptionDialogOpen = ref(false);
const typeDialogOpen = ref(false);
const stepChooserOpen = ref(false);
const sharedReferenceDialogOpen = ref(false);
const clickRole = ref('');
const clickName = ref('');
const clickLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const clickInnerText = ref('');
const pendingStepRemoval = ref<number | undefined>();
const clickRoleBlurred = ref(false);

/*
Determines the Click dialog Role validation message.
---
Inputs: The Click dialog Role value.
---
Output: A required-field message, when applicable.
*/
const clickRoleValidationMessage = computed(
  () => clickRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);
const fillRole = ref('');
const fillName = ref('');
const fillLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const fillInnerText = ref('');
const fillValue = ref('');
const fillRoleBlurred = ref(false);
const fillValueBlurred = ref(false);

/*
Determines the Fill dialog Role validation message.
---
Inputs: The Fill dialog Role value.
---
Output: A required-field message, when applicable.
*/
const fillRoleValidationMessage = computed(
  () => fillRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);

/*
Determines the Fill dialog Value validation message.
---
Inputs: The Fill dialog Value value.
---
Output: A required-field message, when applicable.
*/
const fillValueValidationMessage = computed(
  () => fillValue.value.trim().length === 0 ? t('editor.valueRequired') : undefined
);
const selectOptionRole = ref('');
const selectOptionName = ref('');
const selectOptionLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const selectOptionInnerText = ref('');
const selectOptionSelection = ref('');
const selectOptionMode = ref<'label' | 'value'>('value');
const selectOptionRoleBlurred = ref(false);
const selectOptionSelectionBlurred = ref(false);

/*
Determines the Select option dialog Role validation message.
---
Inputs: The Select option dialog Role value.
---
Output: A required-field message, when applicable.
*/
const selectOptionRoleValidationMessage = computed(
  () => selectOptionRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);

/*
Determines the Select option dialog selection validation message.
---
Inputs: The selection value and active selection mode.
---
Output: The required Value or Label message, when applicable.
*/
const selectOptionSelectionValidationMessage = computed(
  () => selectOptionSelection.value.trim().length === 0 ? selectOptionMode.value === 'value' ? t('editor.valueRequired') : t('editor.labelRequired') : undefined
);
const typeRole = ref('');
const typeName = ref('');
const typeLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const typeInnerText = ref('');
const typeText = ref('');
const typeRoleBlurred = ref(false);
const typeTextBlurred = ref(false);

/*
Determines the Type dialog Role validation message.
---
Inputs: The Type dialog Role value.
---
Output: A required-field message, when applicable.
*/
const typeRoleValidationMessage = computed(
  () => typeRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);

/*
Determines the Type dialog Text validation message.
---
Inputs: The Type dialog Text value.
---
Output: A required-field message, when applicable.
*/
const typeTextValidationMessage = computed(
  () => typeText.value.trim().length === 0 ? t('editor.textRequired') : undefined
);
const assertTextRole = ref('');
const assertTextName = ref('');
const assertTextLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const assertTextInnerText = ref('');
const assertTextExpected = ref('');
const assertTextRoleBlurred = ref(false);
const assertTextExpectedBlurred = ref(false);

/*
Determines the Assert text dialog Role validation message.
---
Inputs: The Assert text dialog Role value.
---
Output: A required-field message, when applicable.
*/
const assertTextRoleValidationMessage = computed(
  () => assertTextRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);

/*
Determines the Assert text dialog expected-text validation message.
---
Inputs: The Assert text dialog expected-text value.
---
Output: A required-field message, when applicable.
*/
const assertTextExpectedValidationMessage = computed(
  () => assertTextExpected.value.trim().length === 0 ? t('editor.expectedTextRequired') : undefined
);
const localeOverrideDialogOpen = ref(false);
const localeOverrideLocale = ref('');
const localeOverrideStepIndex = ref<number | undefined>();
const localeOverrideValue = ref('');
const editingLocaleOverrideLocale = ref<string | undefined>();
const pendingLocaleOverrideRemoval = ref<{ locale: string; stepIndex: number }>();
const assertHtmlRole = ref('');
const assertHtmlName = ref('');
const assertHtmlLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const assertHtmlInnerText = ref('');
const assertHtmlExpected = ref('');
const assertHtmlRoleBlurred = ref(false);
const assertHtmlExpectedBlurred = ref(false);

/*
Determines the Assert HTML dialog Role validation message.
---
Inputs: The Assert HTML dialog Role value.
---
Output: A required-field message, when applicable.
*/
const assertHtmlRoleValidationMessage = computed(
  () => assertHtmlRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);

/*
Determines the Assert HTML dialog expected-HTML validation message.
---
Inputs: The Assert HTML dialog expected-HTML value.
---
Output: A required-field message, when applicable.
*/
const assertHtmlExpectedValidationMessage = computed(
  () => assertHtmlExpected.value.trim().length === 0 ? t('editor.expectedHtmlRequired') : undefined
);
const assertValueRole = ref('');
const assertValueName = ref('');
const assertValueLocatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const assertValueInnerText = ref('');
const assertValueExpected = ref('');
const assertValueRoleBlurred = ref(false);
const assertValueExpectedBlurred = ref(false);

/*
Determines the Assert value dialog Role validation message.
---
Inputs: The Assert value dialog Role value.
---
Output: A required-field message, when applicable.
*/
const assertValueRoleValidationMessage = computed(
  () => assertValueRole.value.trim().length === 0 ? t('editor.roleRequired') : undefined
);

/*
Determines the Assert value dialog expected-value validation message.
---
Inputs: The Assert value dialog expected-value value.
---
Output: A required-field message, when applicable.
*/
const assertValueExpectedValidationMessage = computed(
  () => assertValueExpected.value.trim().length === 0 ? t('editor.expectedValueRequired') : undefined
);
const stepKeys = new WeakMap<object, number>();
let nextStepKey = 0;
const stepCardList = ref<HTMLElement>();
let heightTransitionToken = 0;

const navigateUrlBlurred = ref(false);

/*
Determines validation issues for the current Navigate dialog URL.
---
Inputs: The selected case and new Step's dialog URL.
---
Output: URL-specific validation issues for the pending navigate step.
*/
const navigateValidationIssues = computed(
  () => {
    if (selectedCase.value === undefined) {
      return [];
    }
    const steps = [...selectedCase.value.steps, { action: 'navigate', name: 'Draft', description: 'Draft', protocol: navigateProtocol.value, url: navigateUrl.value }];
    const validation = validateCase({ ...selectedCase.value, steps });
    return validation.valid ? [] : validation.issues.filter((issue) => issue.path === `/steps/${steps.length - 1}/url`);
  }
);

/*
Animates the step-card list height while Edit/View controls change its content.
---
Inputs: The current rendered list height before Vue applies an editing-mode update.
---
Output: A height transition that finishes at the updated rendered list size.
*/
async function animateStepCardListHeight(): Promise<void> {
  const element = stepCardList.value;
  if (element === undefined) {
    return;
  }
  const token = heightTransitionToken + 1;
  heightTransitionToken = token;
  element.style.height = '';
  const startingHeight = element.getBoundingClientRect().height;
  await nextTick();
  if (token !== heightTransitionToken || element !== stepCardList.value) {
    return;
  }
  const endingHeight = element.getBoundingClientRect().height;
  if (startingHeight === endingHeight) {
    return;
  }
  element.style.height = `${startingHeight}px`;
  void element.offsetHeight;
  element.style.height = `${endingHeight}px`;
  element.addEventListener('transitionend', (event) => {
    if (event.propertyName === 'height' && token === heightTransitionToken) {
      element.style.height = '';
    }
  }, { once: true });
  setTimeout(() => {
    if (token === heightTransitionToken) {
      element.style.height = '';
    }
  }, 250);
}

watch(() => props.editing, () => {
  void animateStepCardListHeight();
}, { flush: 'pre' });

/*
Opens the dialog for a new Navigate Step.
---
Inputs: The selected case-reference path.
---
Output: A reset creation dialog.
*/
function addNavigateStep(): void {
  navigateProtocol.value = 'https://';
  navigateUrl.value = '';
  navigateUrlBlurred.value = false;
  navigateDialogOpen.value = true;
}

/*
Opens the appropriate step-authoring dialog for a chosen action.
---
Inputs: The action selected in the step chooser.
---
Output: A visible dialog with fields reset for a new step.
*/
function chooseStep(action: 'assertHtml' | 'assertText' | 'assertValue' | 'click' | 'fill' | 'navigate' | 'retryCheckpoint' | 'selectOption' | 'sharedSteps' | 'type'): void {
  stepChooserOpen.value = false;
  if (action === 'retryCheckpoint') {
    checkpointDialogOpen.value = true;
    return;
  }
  if (action === 'sharedSteps') {
    if (props.sharedStepsId === undefined && editorFeatures.value.sharedSteps) {
      sharedReferenceDialogOpen.value = true;
    }
    return;
  }
  if (action !== 'navigate') {
    pendingLocatorAction.value = action;
    locatorChooserOpen.value = true;
    return;
  }
  addNavigateStep();
}

/*
Opens the chosen locator-based Step creation form.
---
Inputs: The selected Step action.
---
Output: The initialised Step form.
*/
function openLocatorStep(action: StepAction): void {
  if (action === 'assertValue') {
    addAssertValueStep();
    return;
  }
  if (action === 'assertHtml') {
    addAssertHtmlStep();
    return;
  }
  if (action === 'assertText') {
    addAssertTextStep();
    return;
  }
  if (action === 'click') {
    addClickStep();
    return;
  }
  if (action === 'type') {
    addTypeStep();
    return;
  }
  if (action === 'fill') {
    addFillStep();
    return;
  }
  if (action === 'selectOption') {
    addSelectOptionStep();
    return;
  }
  addNavigateStep();
}

/*
Opens the selected quick-add form for a Case Step.
---
Inputs: The requested Step action.
---
Output: Its creation dialog or a checkpoint confirmation.
*/
function quickAddStep(action: StepAction): void {
  chooseStep(action);
}

/*
Opens a Step form for the chosen locator type.
---
Inputs: The selected locator type.
---
Output: An initialised Step creation form.
*/
function chooseStepLocator(type: LocatorPreference): void {
  locatorChooserOpen.value = false;
  const action = pendingLocatorAction.value;
  pendingLocatorAction.value = undefined;
  if (action === undefined) {
    return;
  }
  openLocatorStep(action);
  if (action === 'click') clickLocatorType.value = type;
  if (action === 'type') typeLocatorType.value = type;
  if (action === 'fill') fillLocatorType.value = type;
  if (action === 'selectOption') selectOptionLocatorType.value = type;
  if (action === 'assertText') assertTextLocatorType.value = type;
  if (action === 'assertHtml') assertHtmlLocatorType.value = type;
  if (action === 'assertValue') assertValueLocatorType.value = type;
  saveLocatorPreference(type);
}

/*
Adds a retry checkpoint created in its dialog.
---
Inputs: A validated checkpoint from its dialog.
---
Output: A new checkpoint in the selected Case.
*/
function saveCheckpoint(step: RetryCheckpointStep): void {
  checkpointDialogOpen.value = false;
  if (selectedCase.value !== undefined) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, step]);
  }
}

/*
Saves the valid Navigate-step fields to the selected case document.
---
Inputs: The current Navigate-step dialog state.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveNavigateStep(navigate: NavigateStep): void {
  if (navigateValidationIssues.value.length > 0) {
    navigateUrlBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, navigate]);
  }
}

/*
Resets Navigate dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Navigate dialog.
---
Output: A blank URL and hidden validation feedback.
*/
function resetNavigateDialog(): void {
  navigateProtocol.value = 'https://';
  navigateUrl.value = '';
  navigateUrlBlurred.value = false;
}

/*
Opens an empty Click-step dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Click-step dialog for a new step.
*/
function addClickStep(): void {
  clickLocatorType.value = readLocatorPreference();
  clickInnerText.value = '';
  clickRole.value = '';
  clickName.value = '';
  clickRoleBlurred.value = false;
  clickDialogOpen.value = true;
}

/*
Saves the valid Click-step fields to the selected case document.
---
Inputs: The validated Click step emitted by the dialog.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveClickStep(click: ClickStep): void {
  if (clickRoleValidationMessage.value !== undefined) {
    clickRoleBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, click]);
  }
}

/*
Resets Click dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Click dialog.
---
Output: Blank locator fields and hidden validation feedback.
*/
function resetClickDialog(): void {
  clickRole.value = '';
  clickName.value = '';
  clickRoleBlurred.value = false;
}

/*
Opens an empty Type-step dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Type-step dialog for a new step.
*/
function addTypeStep(): void {
  typeLocatorType.value = readLocatorPreference();
  typeInnerText.value = '';
  typeRole.value = '';
  typeName.value = '';
  typeText.value = '';
  typeRoleBlurred.value = false;
  typeTextBlurred.value = false;
  typeDialogOpen.value = true;
}

/*
Saves the valid Type-step fields to the selected case document.
---
Inputs: The validated Type step emitted by the dialog.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveTypeStep(type: TypeStep): void {
  if (typeRoleValidationMessage.value !== undefined || typeTextValidationMessage.value !== undefined) {
    typeRoleBlurred.value = true;
    typeTextBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, type]);
  }
}

/*
Resets Type dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Type dialog.
---
Output: Blank fields and hidden validation feedback.
*/
function resetTypeDialog(): void {
  typeRole.value = '';
  typeName.value = '';
  typeText.value = '';
  typeRoleBlurred.value = false;
  typeTextBlurred.value = false;
}

/*
Opens an empty Assert text-step dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Assert text-step dialog for a new step.
*/
function addAssertTextStep(): void {
  assertTextLocatorType.value = readLocatorPreference();
  assertTextInnerText.value = '';
  assertTextRole.value = '';
  assertTextName.value = '';
  assertTextExpected.value = '';
  assertTextRoleBlurred.value = false;
  assertTextExpectedBlurred.value = false;
  assertTextDialogOpen.value = true;
}

/*
Saves the valid Assert text-step fields to the selected case document.
---
Inputs: The current Assert text-step dialog state.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveAssertTextStep(assertion: AssertTextStep): void {
  if (assertTextRoleValidationMessage.value !== undefined || assertTextExpectedValidationMessage.value !== undefined) {
    assertTextRoleBlurred.value = true;
    assertTextExpectedBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, assertion]);
  }
}

/*
Resets Assert text dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Assert text dialog.
---
Output: Blank fields and hidden validation feedback.
*/
function resetAssertTextDialog(): void {
  assertTextRole.value = '';
  assertTextName.value = '';
  assertTextExpected.value = '';
  assertTextRoleBlurred.value = false;
  assertTextExpectedBlurred.value = false;
}

/*
Reads locale-specific expected values from an authored assertion step.
---
Inputs: A raw assertion-step value.
---
Output: Detached locale/value pairs suitable for dialog editing.
*/
function readExpectedLocaleOverrides(step: unknown): LocaleOverride[] {
  const locales = (step as { expected?: { locales?: unknown } }).expected?.locales;
  if (locales === null || locales === undefined || typeof locales !== 'object' || Array.isArray(locales)) {
    return [];
  }
  return Object.entries(locales).flatMap(([locale, value]) => typeof value === 'string' ? [{ locale, value }] : []);
}

/*
Returns a localized assertion step's overrides in locale-code order.
---
Inputs: A raw assertion-step value.
---
Output: Detached override entries sorted alphabetically by locale.
*/
function getSortedExpectedLocaleOverrides(step: unknown): LocaleOverride[] {
  return readExpectedLocaleOverrides(step).sort((first, second) => first.locale.localeCompare(second.locale));
}

/*
Returns whether a case-step card supports localized expected values.
---
Inputs: A raw case-step value.
---
Output: Whether locale overrides are applicable to the card.
*/
function isLocalizedExpectedValueStep(step: unknown): boolean {
  const action = (step as { action?: string }).action;
  return action === 'assertHtml' || action === 'assertText' || action === 'assertValue';
}

/*
Returns the action for the assertion currently being localized.
---
Inputs: The selected locale-override step index and current case document.
---
Output: The supported assertion action, or no value when no step is selected.
*/
function getLocaleOverrideAction(): 'assertHtml' | 'assertText' | 'assertValue' | undefined {
  if (localeOverrideStepIndex.value === undefined || selectedCase.value === undefined) {
    return undefined;
  }
  const action = (selectedCase.value.steps[localeOverrideStepIndex.value] as { action?: string } | undefined)?.action;
  return action === 'assertHtml' || action === 'assertText' || action === 'assertValue' ? action : undefined;
}

/*
Returns the localized label for the current override value field.
---
Inputs: The assertion action currently being localized.
---
Output: The matching expected-value field label.
*/
function getLocaleOverrideValueLabel(): string {
  const action = getLocaleOverrideAction();
  if (action === 'assertHtml') {
    return t('editor.expectedHtml');
  }
  if (action === 'assertValue') {
    return t('editor.expectedValue');
  }
  return t('editor.expectedText');
}

/*
Returns the required-value feedback for the current override value field.
---
Inputs: The assertion action currently being localized.
---
Output: The matching localized validation message.
*/
function getLocaleOverrideValueValidationMessage(): string {
  const action = getLocaleOverrideAction();
  if (action === 'assertHtml') {
    return t('editor.expectedHtmlRequired');
  }
  if (action === 'assertValue') {
    return t('editor.expectedValueRequired');
  }
  return t('editor.expectedTextRequired');
}

/*
Returns whether the locale-override tab is selected for a step.
---
Inputs: The selected case-step index.
---
Output: Whether the Locale overrides tab is active for that step.
*/
/*
Opens a blank locale-override dialog for one localized assertion step.
---
Inputs: The selected case-step index.
---
Output: A visible locale-override dialog with empty fields.
*/
function addLocaleOverride(index: number): void {
  localeOverrideStepIndex.value = index;
  editingLocaleOverrideLocale.value = undefined;
  localeOverrideLocale.value = '';
  localeOverrideValue.value = '';
  localeOverrideDialogOpen.value = true;
}

/*
Opens a locale-override dialog prefilled from one localized assertion step entry.
---
Inputs: The selected case-step index and locale override.
---
Output: A visible locale-override dialog with existing fields.
*/
function editLocaleOverride(index: number, override: LocaleOverride): void {
  localeOverrideStepIndex.value = index;
  editingLocaleOverrideLocale.value = override.locale;
  localeOverrideLocale.value = override.locale;
  localeOverrideValue.value = override.value;
  localeOverrideDialogOpen.value = true;
}

/*
Saves a locale-override dialog entry to its localized assertion step.
---
Inputs: The selected step index and dialog locale/value fields.
---
Output: An updated step list with one added or changed override.
*/
function saveLocaleOverride(): void {
  if (selectedCase.value === undefined || props.selectedPath === '' || localeOverrideStepIndex.value === undefined) {
    return;
  }
  const step = selectedCase.value.steps[localeOverrideStepIndex.value];
  if (!isLocalizedExpectedValueStep(step)) {
    return;
  }
  const existingOverrides = readExpectedLocaleOverrides(step);
  const replacing = editingLocaleOverrideLocale.value !== undefined;
  const overrides = replacing
    ? existingOverrides.map((override) => override.locale === editingLocaleOverrideLocale.value ? { locale: localeOverrideLocale.value, value: localeOverrideValue.value } : override)
    : [...existingOverrides, { locale: localeOverrideLocale.value, value: localeOverrideValue.value }];
  updateExpectedLocaleOverrides(localeOverrideStepIndex.value, overrides);
}

/*
Requests confirmation before removing one localized assertion locale override.
---
Inputs: The selected case-step index and locale override.
---
Output: A pending locale-override removal confirmation.
*/
function requestLocaleOverrideRemoval(stepIndex: number, override: LocaleOverride): void {
  pendingLocaleOverrideRemoval.value = { locale: override.locale, stepIndex };
}

/*
Removes a confirmed locale override from its localized assertion step.
---
Inputs: The pending locale-override removal selection.
---
Output: An updated step list without that override.
*/
function confirmLocaleOverrideRemoval(): void {
  if (selectedCase.value !== undefined && props.selectedPath && pendingLocaleOverrideRemoval.value !== undefined) {
    const { locale, stepIndex } = pendingLocaleOverrideRemoval.value;
    const step = selectedCase.value.steps[stepIndex];
    if (isLocalizedExpectedValueStep(step)) {
      updateExpectedLocaleOverrides(stepIndex, readExpectedLocaleOverrides(step).filter((override) => override.locale !== locale));
    }
  }
  pendingLocaleOverrideRemoval.value = undefined;
}

/*
Replaces one localized assertion step's locale override map without changing other data.
---
Inputs: Case-step index and complete override entries.
---
Output: An updated case-step list for the owning bundle.
*/
function updateExpectedLocaleOverrides(index: number, overrides: LocaleOverride[]): void {
  if (selectedCase.value === undefined || props.selectedPath === '') {
    return;
  }
  const step = selectedCase.value.steps[index];
  if (!isLocalizedExpectedValueStep(step)) {
    return;
  }
  const expected = (step as { expected?: { default?: string } }).expected;
  if (expected?.default === undefined) {
    return;
  }
  const locales = Object.fromEntries(overrides.map((override) => [override.locale, override.value]));
  const nextExpected = Object.keys(locales).length === 0 ? { default: expected.default } : { default: expected.default, locales };
  const steps = selectedCase.value.steps.map((candidate, candidateIndex) => candidateIndex === index ? { ...(candidate as Record<string, unknown>), expected: nextExpected } : candidate);
  emit('update:steps', props.selectedPath, steps);
}

/*
Returns a canonical locale when the browser recognizes the supplied tag.
---
Inputs: A raw locale tag.
---
Output: A canonical locale code or no value for an invalid tag.
*/
function getCanonicalLocale(locale: string): string | undefined {
  try {
    return Intl.getCanonicalLocales(locale)[0];
  } catch {
    return undefined;
  }
}

/*
Returns the override selected by the plan's configured locale.
---
Inputs: A raw localized assertion step and the current plan locale.
---
Output: The matching override, or no value when the default applies.
*/
function getConfiguredLocaleOverride(step: unknown): LocaleOverride | undefined {
  const planLocale = getCanonicalLocale(props.planLocale);
  if (planLocale === undefined) {
    return undefined;
  }
  return readExpectedLocaleOverrides(step).find((override) => getCanonicalLocale(override.locale) === planLocale);
}

/*
Returns whether one locale override matches the configured Plan Locale.
---
Inputs: A locale override from a localized assertion step.
---
Output: Whether that override is active for the configured plan.
*/
function isConfiguredLocaleOverride(override: LocaleOverride): boolean {
  const overrideLocale = getCanonicalLocale(override.locale);
  const planLocale = getCanonicalLocale(props.planLocale);
  return overrideLocale !== undefined && planLocale !== undefined && overrideLocale === planLocale;
}

/*
Returns the default expected value from a localized assertion step.
---
Inputs: A raw Assert text step.
---
Output: The authored default expected text.
*/
function getExpectedDefaultValue(step: unknown): string {
  const value = (step as { expected?: { default?: unknown } }).expected?.default;
  return typeof value === 'string' ? previewAssertionText(value, step) : '';
}

/*
Previews assertion text without resolving protected environment values.
---
Inputs: Authored text and its Step scope.
---
Output: Locale-aware text with safe placeholders for unavailable values.
*/
function previewAssertionText(value: string, step: unknown): string {
  const parsed = parseVariableTemplate(value);
  if (!parsed.valid) return value;
  return parsed.parts.map((part) => {
    if (part.kind === 'text') return part.value;
    const result = resolveHiddenVariable({ name: part.name, locale: props.planLocale, planVariables: props.planVariables ?? {}, caseDraft: selectedCase.value, step });
    return result.kind === 'literal' ? result.value : result.kind === 'missing' ? t('editor.variableUnavailable', { name: part.name }) : t('editor.hiddenVariableUnknown');
  }).join('');
}

/*
Identifies the variable supplying the active assertion expectation.
---
Inputs: An assertion step and the configured Plan locale.
---
Output: Its default variable name when no literal locale override applies.
*/
function getExpectedVariableName(step: unknown): string | undefined {
  const assertion = step as { action?: string; expected?: { default?: unknown } };
  const value = assertion.expected?.default;
  if (!['assertText', 'assertHtml', 'assertValue'].includes(assertion.action ?? '')) {
    return undefined;
  }
  const selected = getConfiguredLocaleOverride(step)?.value ?? value;
  return typeof selected === 'string' ? wholeTokenName(selected) : undefined;
}

/*
Finds the active locale of an assertion's default variable.
---
Inputs: A raw assertion step and the current variable scopes.
---
Output: The matching variable locale, if one applies.
*/
function getExpectedVariableLocale(step: unknown): string | undefined {
  const name = getExpectedVariableName(step);
  if (name === undefined) {
    return undefined;
  }
  const caseData = selectedCase.value as (CaseDraft & { variables?: Record<string, VariableDefinition>; dataSets?: { default?: Record<string, VariableDefinition> } }) | undefined;
  const stepVariables = (step as { variables?: Record<string, VariableDefinition> }).variables;
  const result = resolveVariable({ name, locale: props.planLocale, today: localDate(), planVariables: props.planVariables as Record<string, VariableDefinition> | undefined, caseVariables: caseData?.variables, dataSetVariables: caseData?.dataSets?.default, stepVariables });
  if (!result.resolved) {
    return undefined;
  }
  const definition = result.source === 'step' ? stepVariables?.[name] : result.source === 'dataSet' ? caseData?.dataSets?.default?.[name] : result.source === 'case' ? caseData?.variables?.[name] : props.planVariables?.[name];
  return Object.keys(definition?.locales ?? {}).find((locale) => getCanonicalLocale(locale) === getCanonicalLocale(props.planLocale));
}

/*
Opens an empty Assert HTML-step dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Assert HTML-step dialog for a new step.
*/
function addAssertHtmlStep(): void {
  assertHtmlLocatorType.value = readLocatorPreference();
  assertHtmlInnerText.value = '';
  assertHtmlRole.value = '';
  assertHtmlName.value = '';
  assertHtmlExpected.value = '';
  assertHtmlRoleBlurred.value = false;
  assertHtmlExpectedBlurred.value = false;
  assertHtmlDialogOpen.value = true;
}

/*
Saves the valid Assert HTML-step fields to the selected case document.
---
Inputs: The current Assert HTML-step dialog state.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveAssertHtmlStep(assertion: AssertHtmlStep): void {
  if (assertHtmlRoleValidationMessage.value !== undefined || assertHtmlExpectedValidationMessage.value !== undefined) {
    assertHtmlRoleBlurred.value = true;
    assertHtmlExpectedBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, assertion]);
  }
}

/*
Resets Assert HTML dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Assert HTML dialog.
---
Output: Blank fields and hidden validation feedback.
*/
function resetAssertHtmlDialog(): void {
  assertHtmlRole.value = '';
  assertHtmlName.value = '';
  assertHtmlExpected.value = '';
  assertHtmlRoleBlurred.value = false;
  assertHtmlExpectedBlurred.value = false;
}

/*
Opens an empty Assert value-step dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Assert value-step dialog for a new step.
*/
function addAssertValueStep(): void {
  assertValueLocatorType.value = readLocatorPreference();
  assertValueInnerText.value = '';
  assertValueRole.value = '';
  assertValueName.value = '';
  assertValueExpected.value = '';
  assertValueRoleBlurred.value = false;
  assertValueExpectedBlurred.value = false;
  assertValueDialogOpen.value = true;
}

/*
Saves the valid Assert value-step fields to the selected case document.
---
Inputs: The current Assert value-step dialog state.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveAssertValueStep(assertion: AssertValueStep): void {
  if (assertValueRoleValidationMessage.value !== undefined || assertValueExpectedValidationMessage.value !== undefined) {
    assertValueRoleBlurred.value = true;
    assertValueExpectedBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, assertion]);
  }
}

/*
Resets Assert value dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Assert value dialog.
---
Output: Blank fields and hidden validation feedback.
*/
function resetAssertValueDialog(): void {
  assertValueRole.value = '';
  assertValueName.value = '';
  assertValueExpected.value = '';
  assertValueRoleBlurred.value = false;
  assertValueExpectedBlurred.value = false;
}

/*
Opens an empty Fill-step dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Fill-step dialog for a new step.
*/
function addFillStep(): void {
  fillLocatorType.value = readLocatorPreference();
  fillInnerText.value = '';
  fillRole.value = '';
  fillName.value = '';
  fillValue.value = '';
  fillRoleBlurred.value = false;
  fillValueBlurred.value = false;
  fillDialogOpen.value = true;
}

/*
Saves the valid Fill-step fields to the selected case document.
---
Inputs: The validated Fill step emitted by the dialog.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveFillStep(fill: FillStep): void {
  if (fillRoleValidationMessage.value !== undefined || fillValueValidationMessage.value !== undefined) {
    fillRoleBlurred.value = true;
    fillValueBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, fill]);
  }
}

/*
Resets Fill dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Fill dialog.
---
Output: Blank fields and hidden validation feedback.
*/
function resetFillDialog(): void {
  fillRole.value = '';
  fillName.value = '';
  fillValue.value = '';
  fillRoleBlurred.value = false;
  fillValueBlurred.value = false;
}

/*
Opens an empty Select option dialog for the selected case document.
---
Inputs: The selected case reference.
---
Output: A visible Select option dialog for a new step.
*/
function addSelectOptionStep(): void {
  selectOptionLocatorType.value = readLocatorPreference();
  selectOptionInnerText.value = '';
  selectOptionRole.value = '';
  selectOptionName.value = '';
  selectOptionSelection.value = '';
  selectOptionMode.value = 'value';
  selectOptionRoleBlurred.value = false;
  selectOptionSelectionBlurred.value = false;
  selectOptionDialogOpen.value = true;
}

/*
Saves the valid Select option fields to the selected case document.
---
Inputs: The current Select option dialog state.
---
Output: An updated case-step list or visible validation feedback.
*/
function saveSelectOptionStep(selection: SelectOptionStep): void {
  if (selectOptionRoleValidationMessage.value !== undefined || selectOptionSelectionValidationMessage.value !== undefined) {
    selectOptionRoleBlurred.value = true;
    selectOptionSelectionBlurred.value = true;
    return;
  }
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, [...selectedCase.value.steps, selection]);
  }
}

/*
Resets Select option dialog fields and visible validation to their new-step defaults.
---
Inputs: A Reset action in the Select option dialog.
---
Output: Blank fields, Value selection mode, and hidden validation feedback.
*/
function resetSelectOptionDialog(): void {
  selectOptionRole.value = '';
  selectOptionName.value = '';
  selectOptionSelection.value = '';
  selectOptionMode.value = 'value';
  selectOptionRoleBlurred.value = false;
  selectOptionSelectionBlurred.value = false;
}

/*
Identifies which dedicated step-details component renders a raw step.
---
Inputs: A raw case-step value.
---
Output: Its action identifier, or Navigate as the legacy display fallback.
*/
function getStepAction(step: unknown): string {
  return typeof step === 'object' && step !== null ? (step as { action?: string }).action ?? 'navigate' : 'navigate';
}

/*
Returns the localized header label for a supported authored step.
---
Inputs: A raw case-step value.
---
Output: The action label shown in the step card header.
*/
function getStepActionLabel(step: unknown): string {
  const action = getStepAction(step);
  if (action === 'retryCheckpoint') {
    return t('editor.retryCheckpoint');
  }
  if (action === 'sharedSteps') {
    return t('editor.sharedSteps');
  }
  if (action === 'assertValue') {
    return t('editor.assertValue');
  }
  if (action === 'assertHtml') {
    return t('editor.assertHtml');
  }
  if (action === 'assertText') {
    return t('editor.assertText');
  }
  if (action === 'click') {
    return t('editor.click');
  }
  if (action === 'type') {
    return t('editor.type');
  }
  if (action === 'fill') {
    return t('editor.fill');
  }
  if (action === 'selectOption') {
    return t('editor.selectOption');
  }
  return t('editor.navigate');
}

/*
Requests confirmation before cloning a selected case step.
---
Inputs: The index of the selected case step.
---
Output: A pending clone confirmation.
*/
function requestStepClone(index: number): void {
  pendingStepClone.value = index;
}

/*
Appends an independent copy of the confirmed case step.
---
Inputs: The pending index and current case steps.
---
Output: A cloned step in the case draft.
*/
function confirmStepClone(): void {
  if (pendingStepClone.value !== undefined && selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, cloneCaseStep(selectedCase.value.steps, pendingStepClone.value));
  }
  pendingStepClone.value = undefined;
}

/*
Opens a confirmation dialog before removing a selected step.
---
Inputs: The index of the selected case step.
---
Output: A pending step-removal confirmation.
*/
function requestStepRemoval(index: number): void {
  pendingStepRemoval.value = index;
}

/*
Removes the confirmed step from the selected case document.
---
Inputs: A confirmed pending step index.
---
Output: A step-removal event for the owning bundle.
*/
function confirmStepRemoval(): void {
  if (pendingStepRemoval.value !== undefined && props.selectedPath) {
    emit('remove:step', props.selectedPath, pendingStepRemoval.value);
  }
  pendingStepRemoval.value = undefined;
}

/*
Moves one selected case step by one position.
---
Inputs: The current step index and an adjacent movement direction.
---
Output: A reordered step list for the selected case document.
*/
function moveStep(index: number, direction: -1 | 1): void {
  if (selectedCase.value !== undefined && props.selectedPath) {
    emit('update:steps', props.selectedPath, moveCaseStep(selectedCase.value.steps, index, index + direction));
  }
}

/*
Updates or clears one step timeout without changing its action data.
---
Inputs: A step index and raw timeout value from its card.
---
Output: An updated case-step list with an optional timeout property.
*/
function changeStepTimeout(index: number, timeout: number | string): void {
  if (selectedCase.value === undefined || props.selectedPath === '') {
    return;
  }
  const currentStep = selectedCase.value.steps[index];
  const steps = updateCaseStepTimeout(selectedCase.value.steps, index, timeout);
  const updatedStep = steps[index];
  if (typeof currentStep === 'object' && currentStep !== null && typeof updatedStep === 'object' && updatedStep !== null) {
    const key = stepKeys.get(toRaw(currentStep));
    if (key !== undefined) {
      stepKeys.set(toRaw(updatedStep), key);
    }
  }
  emit('update:steps', props.selectedPath, steps);
}

/*
Returns the step-detail component for an authored action.
---
Inputs: A raw case-step value.
---
Output: The component that renders that step's card; each card owns its draft typing.
*/
function getStepDetailComponent(step: unknown): Component {
  const action = getStepAction(step);
  if (action === 'retryCheckpoint') return RetryCheckpointDetails;
  if (action === 'sharedSteps') return SharedStepsReferenceDetails;
  if (action === 'click') return ClickStepDetails;
  if (action === 'type') return TypeStepCard;
  if (action === 'fill') return FillStepDetails;
  if (action === 'selectOption') return SelectOptionStepDetails;
  if (action === 'assertText') return AssertTextStepDetails;
  if (action === 'assertHtml') return AssertHtmlStepDetails;
  if (action === 'assertValue') return AssertValueStepDetails;
  return NavigateStepDetails;
}

/*
Adds a Case reference to an existing shared-step group.
---
Inputs: An authored reference.
---
Output: An updated Case step list without changing the group definition.
*/
function saveSharedReference(reference: SharedStepsReference): void {
  sharedReferenceDialogOpen.value = false;
  if (selectedCase.value === undefined || props.sharedStepsId !== undefined || !Object.hasOwn(props.sharedGroups ?? {}, reference.id)) return;
  emit('update:steps', props.selectedPath, [...selectedCase.value.steps, reference]);
}

/*
Returns sorted locale overrides annotated for the configured plan locale.
---
Inputs: A raw localized assertion step.
---
Output: Display-ready locale override values.
*/
function getLocaleOverrideItems(step: unknown): Array<LocaleOverride & { active: boolean }> {
  return getSortedExpectedLocaleOverrides(step).map((override) => ({ ...override, active: isConfiguredLocaleOverride(override) }));
}

/*
Returns a stable local key for an authored step object.
---
Inputs: A raw case-step value.
---
Output: A component-local key that survives a reordered step list.
*/
function getStepKey(step: unknown): string {
  if (typeof step !== 'object' || step === null) {
    return `invalid-${String(step)}`;
  }
  const rawStep = toRaw(step);
  let key = stepKeys.get(rawStep);
  if (key === undefined) {
    key = nextStepKey;
    nextStepKey += 1;
    stepKeys.set(rawStep, key);
  }
  return `step-${key}`;
}

/*
Opens one step in its own route without intercepting an editor control.
---
Inputs: The selected step index and its click event.
---
Output: Navigation to the matching step route.
*/
function openStep(index: number, event: MouseEvent): void {
  if (props.preview || bulkSelecting.value) {
    return;
  }
  if ((event.target as HTMLElement).closest('button, input, select, textarea, a')) {
    return;
  }
  if (props.sharedStepsId !== undefined) {
    void router.push({ name: 'shared-step', params: { sharedStepsId: props.sharedStepsId, stepIndex: index } });
    return;
  }
  void router.push({ name: 'step', params: { cardIndex: props.caseIndex, stepIndex: index } });
}
</script>

<template>
  <section
    v-if="selectedCase"
    :aria-label="t('editor.caseDetails')"
  >
    <h2
      v-if="!hideHeading"
      id="case-references-heading"
      class="h3 my-3"
    >{{ t('editor.steps') }}</h2>
    <div
      v-if="invalidStepIndexes.length > 0"
      class="alert alert-danger"
      role="alert"
    >{{ t('editor.invalidStepSummary', { count: invalidStepIndexes.length }) }}</div>
    <div
      v-if="editing && route.name !== 'step' && !bulkSelecting"
      class="d-flex flex-wrap align-items-start gap-2 mb-3"
    >
      <IconOnlyButton
        class="btn btn-outline-secondary"
        icon="fa-solid fa-plus"
        :label="t('editor.add')"
        @click="stepChooserOpen = true"
      />
      <div
        v-if="route.name === 'case' && !props.preview"
        class="btn-group flex-wrap"
        role="group"
        :aria-label="t('editor.quickAdd')"
      >
        <IconOnlyButton
          v-for="action in quickStepActions"
          class="btn btn-outline-secondary"
          :key="action"
          :icon="stepActionIcons[action]"
          :label="t('editor.quickAddStep', { step: t(`editor.${action}`) })"
          :title="t('editor.quickAddStep', { step: t(`editor.${action}`) })"
          @click="quickAddStep(action)"
        />
        <IconOnlyButton
          v-if="editorFeatures.sharedSteps"
          class="btn btn-outline-secondary"
          :icon="stepActionIcons.sharedSteps"
          :label="t('editor.quickAddStep', { step: t('editor.sharedSteps') })"
          :title="t('editor.quickAddStep', { step: t('editor.sharedSteps') })"
          @click="chooseStep('sharedSteps')"
        />
      </div>
      <button
        v-if="route.name === 'case' && !props.preview && props.sharedStepsId === undefined && selectedCase.steps.length > 0"
        class="btn btn-outline-secondary"
        type="button"
        @click="bulkSelecting = true"
      >{{ t('editor.bulkSelection') }}</button>
    </div>
    <div
      v-if="bulkSelecting && editing"
      class="mb-3"
    >
      <p>{{ t('editor.bulkSelectionInstructions') }}</p>
      <p>{{ t('editor.extractSelectionCount', { count: selectedBulkSteps.length }) }}</p>
      <div
        class="d-flex flex-wrap gap-2"
        role="group"
      >
        <button
          class="btn btn-outline-secondary"
          type="button"
          @click="bulkSelecting = false; selectedBulkSteps = []"
        >{{ t('editor.cancel') }}</button>
        <button
          :class="['btn', conversionIssues.length > 0 ? 'btn-warning' : 'btn-outline-secondary']"
          type="button"
          :disabled="selectedBulkSteps.length === 0"
          @click="openExtraction"
        >{{ t('editor.bulkConvertToSharedSteps') }}</button>
        <button
          class="btn btn-outline-danger"
          type="button"
          :disabled="selectedBulkSteps.length === 0"
          @click="requestBulkDeletion"
        >{{ t('editor.bulkDelete') }}</button>
      </div>
    </div>
    <p
      v-if="selectedCase.steps.length === 0"
      :class="!props.preview && (route.name === 'case' || props.sharedStepsId !== undefined) ? 'visually-hidden' : 'mb-0 text-body-secondary'"
    >{{ !props.preview && props.sharedStepsId !== undefined ? t('editor.noSharedGroupSteps') : route.name === 'case' && !props.preview ? t('editor.noCaseSteps') : t('editor.caseStepCount', { count: 0 }) }}</p>
    <div
      v-else
      ref="stepCardList"
      class="step-card-list"
    >
      <TransitionGroup
        name="step"
        tag="div"
        class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"
      >
        <div
          v-for="item in displayedSteps"
          :key="getStepKey(item.step)"
          class="col"
          @click="openStep(item.index, $event)"
        >
          <component
            :is="getStepDetailComponent(item.step)"
            :action-label="getStepActionLabel(item.step)"
            :editing="editing && !bulkSelecting && !hasUnsupportedInnerTextCondition(item.step)"
            :effective-locale="getConfiguredLocaleOverride(item.step)?.locale ?? getExpectedVariableLocale(item.step) ?? props.planLocale"
            :effective-value="getConfiguredLocaleOverride(item.step) === undefined ? getExpectedDefaultValue(item.step) : previewAssertionText(getConfiguredLocaleOverride(item.step)!.value, item.step)"
            :has-locale-override="getConfiguredLocaleOverride(item.step) !== undefined || getExpectedVariableLocale(item.step) !== undefined"
            :index="item.index"
            :invalid="invalidStepIndexes.includes(item.index)"
            :locale-overrides="getLocaleOverrideItems(item.step)"
            :variable-name="getExpectedVariableName(item.step)"
            :step="item.step"
            :shared-groups="props.sharedGroups"
            :step-count="selectedCase.steps.length"
            :timeout="typeof item.step === 'object' && item.step !== null ? (item.step as { timeout?: unknown }).timeout : undefined"
            @add-locale-override="addLocaleOverride(item.index)"
            @clone="requestStepClone(item.index)"
            @edit-locale-override="editLocaleOverride(item.index, $event)"
            @move="moveStep(item.index, $event)"
            @remove="requestStepRemoval(item.index)"
            @remove-locale-override="requestLocaleOverrideRemoval(item.index, $event)"
            @update:timeout="changeStepTimeout(item.index, $event)"
          />
        </div>
      </TransitionGroup>
    </div>
    <ExtractSharedStepsDialog
      v-if="extractionSnapshot !== undefined"
      :existing-ids="Object.keys(props.sharedGroups ?? {})"
      :steps="selectedBulkSteps.map((index) => ({ number: index + 1, name: readStepName(index) || getStepActionLabel(selectedCase.steps[index]) }))"
      @close="extractionSnapshot = undefined"
      @create="confirmExtraction"
    />
    <BundleIssuesModal
      v-if="bulkIssues !== undefined"
      :close-label="t('editor.close')"
      :issues="bulkIssues.issues"
      :message="bulkIssues.message"
      :title="t('editor.bulkActionUnavailable')"
      @close="bulkIssues = undefined"
    />
    <ConfirmationModal
      v-if="pendingBulkDeletion !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.bulkDelete')"
      :message="t('editor.bulkDeleteConfirmation', { count: pendingBulkDeletion.indexes.length })"
      :title="t('editor.confirmationTitle')"
      @cancel="pendingBulkDeletion = undefined"
      @confirm="confirmBulkDeletion"
    />
    <NavigateStepDialog
      v-if="navigateDialogOpen"
      :draft="{ url: navigateUrl, protocol: navigateProtocol }"
      :validation-issues="navigateValidationIssues"
      :validation-visible="navigateUrlBlurred"
      @blur="navigateUrlBlurred = true"
      @close="navigateDialogOpen = false"
      @reset="resetNavigateDialog"
      @save="saveNavigateStep"
      @update:url="navigateUrl = $event"
      @update:protocol="navigateProtocol = $event"
    />
    <LocatorChooserDialog
      v-if="locatorChooserOpen"
      @choose="chooseStepLocator"
      @close="locatorChooserOpen = false"
    />
    <ClickStepDialog
      v-if="clickDialogOpen"
      :draft="{ name: clickName, role: clickRole }"
      :initial-inner-text="clickInnerText"
      :lock-locator-type="true"
      :remember-choice="true"
      :initial-locator-type="clickLocatorType"
      :validation-message="clickRoleValidationMessage"
      :validation-visible="clickRoleBlurred"
      @blur="clickRoleBlurred = true"
      @close="clickDialogOpen = false"
      @reset="resetClickDialog"
      @save="saveClickStep"
      @update:name="clickName = $event"
      @update:role="clickRole = $event"
    />
    <TypeStepDialog
      v-if="typeDialogOpen"
      :draft="{ name: typeName, role: typeRole, text: typeText }"
      :initial-inner-text="typeInnerText"
      :initial-locator-type="typeLocatorType"
      :lock-locator-type="true"
      :remember-choice="true"
      :role-validation-message="typeRoleValidationMessage"
      :role-validation-visible="typeRoleBlurred"
      :text-validation-message="typeTextValidationMessage"
      :text-validation-visible="typeTextBlurred"
      @blur:role="typeRoleBlurred = true"
      @blur:text="typeTextBlurred = true"
      @close="typeDialogOpen = false"
      @reset="resetTypeDialog"
      @save="saveTypeStep"
      @update:name="typeName = $event"
      @update:role="typeRole = $event"
      @update:text="typeText = $event"
      @validate="typeRoleBlurred = true; typeTextBlurred = true"
    />
    <FillStepDialog
      v-if="fillDialogOpen"
      :draft="{ name: fillName, role: fillRole, value: fillValue }"
      :initial-inner-text="fillInnerText"
      :initial-locator-type="fillLocatorType"
      :lock-locator-type="true"
      :remember-choice="true"
      :role-validation-message="fillRoleValidationMessage"
      :role-validation-visible="fillRoleBlurred"
      :value-validation-message="fillValueValidationMessage"
      :value-validation-visible="fillValueBlurred"
      @blur:role="fillRoleBlurred = true"
      @blur:value="fillValueBlurred = true"
      @close="fillDialogOpen = false"
      @reset="resetFillDialog"
      @save="saveFillStep"
      @update:name="fillName = $event"
      @update:role="fillRole = $event"
      @update:value="fillValue = $event"
      @validate="fillRoleBlurred = true; fillValueBlurred = true"
    />
    <SelectOptionStepDialog
      v-if="selectOptionDialogOpen"
      :draft="{ name: selectOptionName, role: selectOptionRole, selection: selectOptionSelection, selectionMode: selectOptionMode }"
      :initial-inner-text="selectOptionInnerText"
      :initial-locator-type="selectOptionLocatorType"
      :lock-locator-type="true"
      :remember-choice="true"
      :role-validation-message="selectOptionRoleValidationMessage"
      :role-validation-visible="selectOptionRoleBlurred"
      :selection-validation-message="selectOptionSelectionValidationMessage"
      :selection-validation-visible="selectOptionSelectionBlurred"
      @blur:role="selectOptionRoleBlurred = true"
      @blur:selection="selectOptionSelectionBlurred = true"
      @close="selectOptionDialogOpen = false"
      @reset="resetSelectOptionDialog"
      @save="saveSelectOptionStep"
      @update:name="selectOptionName = $event"
      @update:role="selectOptionRole = $event"
      @update:selection="selectOptionSelection = $event"
      @update:selection-mode="selectOptionMode = $event"
      @validate="selectOptionRoleBlurred = true; selectOptionSelectionBlurred = true"
    />
    <AssertTextStepDialog
      v-if="assertTextDialogOpen"
      :draft="{ name: assertTextName, role: assertTextRole, expected: assertTextExpected }"
      :initial-inner-text="assertTextInnerText"
      :initial-locator-type="assertTextLocatorType"
      :lock-locator-type="true"
      :remember-choice="true"
      :expected-validation-message="assertTextExpectedValidationMessage"
      :expected-validation-visible="assertTextExpectedBlurred"
      :role-validation-message="assertTextRoleValidationMessage"
      :role-validation-visible="assertTextRoleBlurred"
      @blur:expected="assertTextExpectedBlurred = true"
      @blur:role="assertTextRoleBlurred = true"
      @close="assertTextDialogOpen = false"
      @reset="resetAssertTextDialog"
      @save="saveAssertTextStep"
      @update:expected="assertTextExpected = $event"
      @update:name="assertTextName = $event"
      @update:role="assertTextRole = $event"
      @validate="assertTextRoleBlurred = true; assertTextExpectedBlurred = true"
    />
    <LocaleOverrideDialog
      v-if="localeOverrideDialogOpen"
      allow-variable-tokens
      :locale="localeOverrideLocale"
      :multiline="getLocaleOverrideAction() === 'assertHtml'"
      :unavailable-locales="localeOverrideStepIndex === undefined || selectedCase === undefined ? [] : readExpectedLocaleOverrides(selectedCase.steps[localeOverrideStepIndex]).filter((override) => override.locale !== editingLocaleOverrideLocale).map((override) => override.locale)"
      :value="localeOverrideValue"
      :value-label="getLocaleOverrideValueLabel()"
      :value-validation-message="getLocaleOverrideValueValidationMessage()"
      @close="localeOverrideDialogOpen = false"
      @reset="localeOverrideLocale = ''; localeOverrideValue = ''"
      @save="saveLocaleOverride"
      @update:locale="localeOverrideLocale = $event"
      @update:value="localeOverrideValue = $event"
    />
    <AssertHtmlStepDialog
      v-if="assertHtmlDialogOpen"
      :draft="{ role: assertHtmlRole, name: assertHtmlName, expected: assertHtmlExpected }"
      :initial-inner-text="assertHtmlInnerText"
      :initial-locator-type="assertHtmlLocatorType"
      :lock-locator-type="true"
      :remember-choice="true"
      :expected-validation-message="assertHtmlExpectedValidationMessage"
      :expected-validation-visible="assertHtmlExpectedBlurred"
      :role-validation-message="assertHtmlRoleValidationMessage"
      :role-validation-visible="assertHtmlRoleBlurred"
      @blur:expected="assertHtmlExpectedBlurred = true"
      @blur:role="assertHtmlRoleBlurred = true"
      @close="assertHtmlDialogOpen = false"
      @reset="resetAssertHtmlDialog"
      @save="saveAssertHtmlStep"
      @update:expected="assertHtmlExpected = $event"
      @update:name="assertHtmlName = $event"
      @update:role="assertHtmlRole = $event"
      @validate="assertHtmlRoleBlurred = true; assertHtmlExpectedBlurred = true"
    />
    <AssertValueStepDialog
      v-if="assertValueDialogOpen"
      :draft="{ role: assertValueRole, name: assertValueName, expected: assertValueExpected }"
      :initial-inner-text="assertValueInnerText"
      :initial-locator-type="assertValueLocatorType"
      :lock-locator-type="true"
      :remember-choice="true"
      :expected-validation-message="assertValueExpectedValidationMessage"
      :expected-validation-visible="assertValueExpectedBlurred"
      :role-validation-message="assertValueRoleValidationMessage"
      :role-validation-visible="assertValueRoleBlurred"
      @blur:expected="assertValueExpectedBlurred = true"
      @blur:role="assertValueRoleBlurred = true"
      @close="assertValueDialogOpen = false"
      @reset="resetAssertValueDialog"
      @save="saveAssertValueStep"
      @update:expected="assertValueExpected = $event"
      @update:name="assertValueName = $event"
      @update:role="assertValueRole = $event"
      @validate="assertValueRoleBlurred = true; assertValueExpectedBlurred = true"
    />
    <StepChooserDialog
      v-if="stepChooserOpen"
      :allow-shared-steps="props.sharedStepsId === undefined && editorFeatures.sharedSteps"
      @choose="chooseStep"
      @close="stepChooserOpen = false"
    />
    <RetryCheckpointDialog
      v-if="checkpointDialogOpen"
      @close="checkpointDialogOpen = false"
      @save="saveCheckpoint"
    />
    <SharedStepsReferenceDialog
      v-if="sharedReferenceDialogOpen"
      :groups="props.sharedGroups ?? {}"
      @close="sharedReferenceDialogOpen = false"
      @save="saveSharedReference"
    />
    <ConfirmationModal
      v-if="pendingStepClone !== undefined && selectedCase?.steps[pendingStepClone] !== undefined"
      :cancel-label="t('editor.no')"
      :confirm-label="t('editor.yes')"
      confirm-style="primary"
      :message="t('editor.cloneStepConfirmation', { number: pendingStepClone + 1, type: getStepActionLabel(selectedCase.steps[pendingStepClone]) })"
      :title="t('editor.confirmationTitle')"
      @cancel="pendingStepClone = undefined"
      @confirm="confirmStepClone"
    />
    <ConfirmationModal
      v-if="pendingStepRemoval !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.removeCaseReference')"
      :message="t('editor.removeStepConfirmation')"
      :title="t('editor.confirmationTitle')"
      @cancel="pendingStepRemoval = undefined"
      @confirm="confirmStepRemoval"
    />
    <ConfirmationModal
      v-if="pendingLocaleOverrideRemoval !== undefined"
      :cancel-label="t('editor.cancel')"
      :confirm-label="t('editor.remove')"
      :message="t('editor.removeLocaleOverrideConfirmation', { locale: pendingLocaleOverrideRemoval.locale })"
      :title="t('editor.confirmationTitle')"
      @cancel="pendingLocaleOverrideRemoval = undefined"
      @confirm="confirmLocaleOverrideRemoval"
    />
  </section>
</template>

<style scoped>
.step-move {
  transition: transform 180ms ease-in-out;
}

.step-card-list :deep(.card) {
  height: calc(100% - 1rem);
}

.locale-override-active {
  border-top-width: var(--bs-border-width) !important;
  position: relative;
  z-index: 1;
}
</style>
