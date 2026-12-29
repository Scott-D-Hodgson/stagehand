<script setup lang="ts">
import { computed, provide, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import type { ValidationIssue } from '@stagehand/plan-schema';
import { addCaseReference, createBundledEditorDraft, createCaseDraft, moveCaseReference, removeCaseReference, removePlanVariable, savePlanVariable, updateCaseAccessibilitySettings, updateCaseBrowserSettings, updateCaseDefaults, updateCaseNotifications, updateCaseReference, updateCaseTimeout, updatePlanAccessibilitySettings, updatePlanBrowserSettings, updatePlanLocale, updatePlanTimeout, type AccessibilitySettingsDraft, type CaseBrowserSettingsDraft, type CaseDefaultsUpdate, type CaseDraft, type PlanBrowserSettingsDraft, type PlanDefaultsUpdate, type PlanDraft, type VariableDefinitionDraft } from '../../services/planDraftService';
import { validateEditorPlan } from '../../services/validationService';
import type { CaseReferenceCreate } from '../cases/models/caseReferenceCreate';
import type { CasePanelState } from '../cases/models/casePanelState';
import { preparePortableBundleExport, type PreparedPortableBundleExport } from '../../modules/portableBundle/exportService';
import { readPortableBundleFile } from '../../modules/portableBundle/importService';
import CasePage from '../cases/pages/CasePage.vue';
import StepPage from '../steps/pages/StepPage.vue';
import ConfirmationModal from '../controls/dialogs/ConfirmationModal.vue';
import BundleIssuesModal from './dialogs/BundleIssuesModal.vue';
import ExportBundleDialog from './dialogs/ExportBundleDialog.vue';
import NewPlanDialog from './dialogs/NewPlanDialog.vue';
import IconOnlyButton from '../controls/IconOnlyButton.vue';
import PlanPage from './pages/PlanPage.vue';
import SharedStepsPage from '../sharedSteps/pages/SharedStepsPage.vue';
import { createSharedSteps, extractSharedSteps, findSharedStepsReferences, removeSharedSteps, renameSharedSteps, updateSharedSteps, type ExtractSharedStepsRequest } from '../../services/sharedStepsService';
import { showAppliedChanges } from '../../modules/feedback/applyFeedback';
import BooleanVariablePage from '../variables/pages/BooleanVariablePage.vue';
import DateVariablePage from '../variables/pages/DateVariablePage.vue';
import EnvironmentVariablePage from '../variables/pages/EnvironmentVariablePage.vue';
import NumberVariablePage from '../variables/pages/NumberVariablePage.vue';
import TextVariablePage from '../variables/pages/TextVariablePage.vue';
import { findVariableReferences, findVariableRenameConflicts, renameVariableReferences } from '../../services/variableReferenceService';

const props = defineProps<{
  caseDrafts: Record<string, CaseDraft>;
  plan: PlanDraft;
}>();

const emit = defineEmits<{
  'update:case-drafts': [caseDrafts: Record<string, CaseDraft>];
  'update:plan': [plan: PlanDraft];
  'update:bundle': [bundle: { cases: Record<string, CaseDraft>; plan: PlanDraft }];
  'export': [bundle: PreparedPortableBundleExport];
  'import-bundle': [bundle: { cases: Record<string, CaseDraft>; plan: PlanDraft }];
  'new-plan': [id: string];
}>();

const { t } = useTranslation();
const route = useRoute();
const router = useRouter();
const validationRequested = ref(false);

/*
Determines the current validation result for the plan draft.
---
Inputs: The supplied plan draft.
---
Output: The plan validation result.
*/
const planValidation = computed(
  () => validateEditorPlan(props.plan)
);

/*
Determines the current validation issues for the plan draft.
---
Inputs: The plan validation result.
---
Output: An empty list for a valid plan or its validation issues.
*/
const validationIssues = computed(
  () => planValidation.value.valid ? [] : planValidation.value.issues
);

/*
Determines whether the current bundle differs from the bundled sample.
---
Inputs: The plan and case drafts.
---
Output: Whether exporting would include user changes.
*/
const hasUnexportedChanges = computed(
  () => JSON.stringify(props.plan) !== JSON.stringify(createBundledEditorDraft().plan) || JSON.stringify(props.caseDrafts) !== JSON.stringify(createBundledEditorDraft().cases)
);
const confirmation = ref<{ bundle?: { cases: Record<string, CaseDraft>; plan: PlanDraft }; id?: string; index?: number; kind: 'import-bundle' | 'new-plan' | 'remove-reference' }>();
const newPlanDialogOpen = ref(false);
const selectedCasePath = ref(props.plan.cases[0]?.path ?? '');
const importInput = ref<HTMLInputElement>();
const bundleIssues = ref<{ messages: string[]; message: string; title: string }>();
const pendingExportBundle = ref<PreparedPortableBundleExport>();
const editing = ref(true);
const planPanels = ref({ cases: false, sharedSteps: false, variables: false, accessibility: false, browser: false, overrides: false });
provide('stagehandPlanPanels', planPanels);
const casePanels = reactive<Record<string, CasePanelState>>({});
provide('stagehandCasePanels', casePanels);
const stepPanels = reactive<Record<string, Record<string, boolean>>>({});
provide('stagehandStepPanels', stepPanels);

/*
Closes the Plan sections for a newly opened or imported bundle.
---
Inputs: A confirmed replacement of the current plan.
---
Output: Default closed state for every Plan accordion section.
*/
function resetPlanPanels(): void {
  planPanels.value = { cases: false, sharedSteps: false, variables: false, accessibility: false, browser: false, overrides: false };
  for (const path of Object.keys(casePanels)) delete casePanels[path];
  for (const key of Object.keys(stepPanels)) delete stepPanels[key];
}

/*
Creates a shared-step group in the active plan.
---
Inputs: A new group identifier from the creation dialog.
---
Output: An updated plan that can be recovered and exported.
*/
function addSharedSteps(id: string, description: string): void {
  const plan = createSharedSteps(props.plan, id);
  if (plan !== undefined && description.trim()) {
    emit('update:plan', { ...plan, sharedStepsDescriptions: { ...plan.sharedStepsDescriptions, [id.trim()]: description } });
  }
}

/*
Applies a shared-group extraction as a single bundle update.
---
Inputs: The confirmed selection and group details.
---
Output: A recoverable bundle update or an explanation if it became invalid.
*/
function extractCaseSteps(request: ExtractSharedStepsRequest): void {
  const bundle = extractSharedSteps({ plan: props.plan, cases: props.caseDrafts }, request);
  if (bundle === undefined) {
    bundleIssues.value = { title: t('editor.extractSharedSteps'), message: t('editor.extractUnavailable'), messages: [] };
    return;
  }
  emit('update:bundle', bundle);
}

/*
Applies a group's name and description as one editor-draft update.
---
Inputs: The locally edited name and description.
---
Output: An updated bundle, or a message when the request is no longer valid.
*/
function applySharedGroupDetails(details: { name: string; description: string }): void {
  const previousId = String(route.params.sharedStepsId);
  const id = details.name.trim();
  if (!details.description.trim() || !id || !Object.hasOwn(props.plan.sharedSteps ?? {}, previousId)) return;
  const bundle = id === previousId ? { plan: props.plan, cases: props.caseDrafts } : renameSharedSteps({ plan: props.plan, cases: props.caseDrafts }, previousId, id);
  if (bundle === undefined) {
    bundleIssues.value = { title: t('editor.sharedGroupReferences'), message: t('editor.sharedGroupRenameUnavailable'), messages: [] };
    return;
  }
  emit('update:bundle', { ...bundle, plan: { ...bundle.plan, sharedStepsDescriptions: { ...bundle.plan.sharedStepsDescriptions, [id]: details.description } } });
  showAppliedChanges();
  if (id !== previousId && route.name === 'shared-steps' && String(route.params.sharedStepsId) === previousId) {
    void router.replace({ name: 'shared-steps', params: { sharedStepsId: id } });
  }
}

/*
Removes a shared group after checking that references have not changed.
---
Inputs: The confirmed group identifier.
---
Output: An updated bundle, or a list of references that prevent removal.
*/
function removeSharedGroup(id: string): void {
  const current = { plan: props.plan, cases: props.caseDrafts };
  const bundle = removeSharedSteps(current, id);
  if (bundle === undefined) {
    const references = findSharedStepsReferences(current, id);
    bundleIssues.value = { title: t('editor.sharedGroupReferences'), message: t('editor.sharedGroupRemovalBlocked'), messages: references.map((reference) => `${reference.document}: ${reference.path}`) };
    return;
  }
  emit('update:bundle', bundle);
}

/*
Stores an edited shared-step list in the active plan.
---
Inputs: Replacement steps for the currently routed group.
---
Output: An updated plan for recovery and export.
*/
function changeSharedSteps(steps: unknown[]): void {
  const plan = updateSharedSteps(props.plan, String(route.params.sharedStepsId), steps);
  if (plan !== undefined) {
    emit('update:plan', plan);
  }
}

/*
Adapts the active group to the reusable step editor's case-shaped input.
---
Inputs: The routed shared group in the current plan.
---
Output: A temporary editing context that is not stored as a case.
*/
const sharedStepDrafts = computed<Record<string, CaseDraft>>(
  () => ({ shared: { version: 1, id: String(route.params.sharedStepsId), steps: props.plan.sharedSteps?.[String(route.params.sharedStepsId)] ?? [] } })
);

/*
Determines the case index addressed by the current route.
---
Inputs: The route card-index parameter.
---
Output: The numeric case index.
*/
const selectedCaseIndex = computed(
  () => Number(route.params.cardIndex)
);

/*
Determines the selected plan case reference.
---
Inputs: The routed case index and plan case references.
---
Output: The matching case reference, when present.
*/
const selectedCaseReference = computed(
  () => props.plan.cases[selectedCaseIndex.value]
);

/*
Determines the variable addressed by the current route.
---
Inputs: The route variable-name parameter and plan variable collection.
---
Output: The selected variable definition, when present.
*/
const selectedVariable = computed(
  () => props.plan.variables?.[String(route.params.variableName)]
);

/*
Determines the dedicated page component for the routed variable type.
---
Inputs: The selected variable definition and its default value type.
---
Output: A type-specific variable page component.
*/
const selectedVariablePage = computed(
  () => {
    if (selectedVariable.value?.type === 'date') {
      return DateVariablePage;
    }
    const defaultValue = selectedVariable.value?.default;
    if (typeof defaultValue === 'boolean') {
      return BooleanVariablePage;
    }
    if (typeof defaultValue === 'number') {
      return NumberVariablePage;
    }
    if (typeof defaultValue === 'object' && defaultValue !== null) {
      return EnvironmentVariablePage;
    }
    return TextVariablePage;
  }
);

watch(() => props.plan.cases, (references) => {
  if (!references.some((reference) => reference.path === selectedCasePath.value)) {
    selectedCasePath.value = references[0]?.path ?? '';
  }
}, { deep: true });

watch(() => route.params.cardIndex, (routeIndex) => {
  const index = Number(routeIndex);
  const reference = props.plan.cases[index];
  if (reference !== undefined) {
    selectedCasePath.value = reference.path;
  }
}, { immediate: true });

/*
Applies the Plan Default form as one draft update.
---
Inputs: The local name, description, and changed locale.
---
Output: An immutable Plan draft update.
*/
function changePlanDefaults(values: PlanDefaultsUpdate): void {
  const { name: _previousName, description: _previousDescription, ...plan } = props.plan;
  const updated = { ...plan, ...(values.name === undefined ? {} : { name: values.name }), ...(values.description === undefined ? {} : { description: values.description }) };
  emit('update:plan', values.locale === undefined ? updated : updatePlanLocale(updated, values.locale));
}

/*
Updates plan-level browser defaults from plan details.
---
Inputs: A replacement plan-browser settings value.
---
Output: An immutable plan draft update.
*/
function changePlanBrowserSettings(browser: PlanBrowserSettingsDraft): void {
  emit('update:plan', updatePlanBrowserSettings(props.plan, browser));
}

/*
Updates plan-level accessibility defaults from plan details.
---
Inputs: A replacement plan-accessibility settings value.
---
Output: An immutable plan draft update.
*/
function changePlanAccessibilitySettings(accessibility: AccessibilitySettingsDraft): void {
  emit('update:plan', updatePlanAccessibilitySettings(props.plan, accessibility));
}

/*
Updates the plan-wide step timeout from plan details.
---
Inputs: A raw timeout value.
---
Output: An immutable plan draft update.
*/
function changePlanTimeout(timeout: number | string | undefined): void {
  emit('update:plan', updatePlanTimeout(props.plan, timeout));
}

/*
Saves a plan-level variable from the Variables panel.
---
Inputs: A name, definition, and optional prior variable name.
---
Output: An immutable plan draft containing the saved variable.
*/
function changePlanVariable(name: string, definition: VariableDefinitionDraft, previousName: string | undefined): void {
  if (previousName !== undefined && previousName !== name) {
    const bundle = { cases: props.caseDrafts, plan: props.plan };
    const references = findVariableReferences(bundle, previousName);
    const conflicts = references.length === 0 ? [] : findVariableRenameConflicts(bundle, previousName, name);
    if (conflicts.length > 0) {
      bundleIssues.value = { title: t('editor.variableDependencyTitle'), message: t('editor.variableRenameBlocked'), messages: conflicts.map((item) => `${item.document}: ${item.path}`) };
      return;
    }
    const plan = savePlanVariable(props.plan, name, definition, previousName);
    emit('update:case-drafts', renameVariableReferences(props.caseDrafts, previousName, name) as Record<string, CaseDraft>);
    emit('update:plan', { ...plan, ...(plan.sharedSteps === undefined ? {} : { sharedSteps: renameVariableReferences(plan.sharedSteps, previousName, name) as Record<string, unknown[]> }) });
    return;
  }
  emit('update:plan', savePlanVariable(props.plan, name, definition, previousName));
}

/*
Removes one confirmed plan-level variable.
---
Inputs: A variable name selected for removal.
---
Output: An immutable plan draft without that variable.
*/
function removeVariable(name: string): void {
  if (findVariableReferences({ cases: props.caseDrafts, plan: props.plan }, name).length > 0) {
    return;
  }
  emit('update:plan', removePlanVariable(props.plan, name));
}

/*
Navigates to one plan variable's dedicated page.
---
Inputs: A selected plan-variable name.
---
Output: The variable route becomes active.
*/
function selectVariable(name: string): void {
  void router.push({ name: 'variable', params: { variableName: name } });
}

/*
Updates one variable definition from its dedicated page.
---
Inputs: A replacement definition for the routed variable.
---
Output: An immutable plan draft with the saved definition.
*/
function changeSelectedVariable(definition: VariableDefinitionDraft): void {
  const name = String(route.params.variableName);
  if (props.plan.variables?.[name] !== undefined) {
    changePlanVariable(name, definition, name);
  }
}

/*
Sets the plan workspace display mode.
---
Inputs: Whether authoring controls should be available.
---
Output: The selected View or Edit mode is shown.
*/
function setEditing(editingMode: boolean): void {
  editing.value = editingMode;
}

/*
Adds a new case reference to the plan draft.
---
Inputs: The reference path, name, and description supplied by the dialog.
---
Output: An updated plan draft.
*/
function addReference(details: CaseReferenceCreate): void {
  emit('update:plan', addCaseReference(props.plan, details.path));
  emit('update:case-drafts', { ...props.caseDrafts, [details.path]: { ...createCaseDraft(details.path), name: details.name, description: details.description } });
}

/*
Updates an existing case reference in the plan draft.
---
Inputs: The reference index and replacement path supplied by the dialog.
---
Output: An updated plan draft.
*/
function changeReference(index: number, path: string): void {
  const previousPath = props.plan.cases[index]?.path;
  emit('update:plan', updateCaseReference(props.plan, index, path));
  if (previousPath !== undefined) {
    const { [previousPath]: previousCase, ...remainingCases } = props.caseDrafts;
    if (previousPath !== path && casePanels[previousPath] !== undefined) {
      casePanels[path] = casePanels[previousPath];
      delete casePanels[previousPath];
    }
    emit('update:case-drafts', { ...remainingCases, [path]: previousCase ?? createCaseDraft(path) });
  }
}

/*
Moves one case reference by one valid adjacent position.
---
Inputs: A case-reference index and an adjacent movement direction.
---
Output: An updated plan draft while retaining the selected reference path.
*/
function moveReference(index: number, direction: -1 | 1): void {
  emit('update:plan', moveCaseReference(props.plan, index, index + direction));
}

/*
Updates one case-document identifier without changing its other data.
---
Inputs: A case-reference path and replacement raw identifier.
---
Output: An immutable case-draft collection update.
*/
function changeCaseId(path: string, id: string): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: { ...caseDraft, id } });
  }
}

/*
Applies the Case default form as one draft update.
---
Inputs: The Case path and validated Default form values.
---
Output: An immutable Case-draft collection update.
*/
function changeCaseDefaults(path: string, values: CaseDefaultsUpdate): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: updateCaseDefaults(caseDraft, values) });
  }
}

/*
Applies notification settings to one Case.
---
Inputs: A Case path and optional IFTTT settings.
---
Output: An immutable Case-draft collection update.
*/
function changeCaseNotifications(path: string, notifications: { ifttt: { event: string; keyEnv: string } } | undefined): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: updateCaseNotifications(caseDraft, notifications) });
  }
}

/*
Updates or clears browser overrides for one case document.
---
Inputs: A case-reference path and optional case-browser settings.
---
Output: An immutable case-draft collection update.
*/
function changeCaseBrowserSettings(path: string, browser: CaseBrowserSettingsDraft | undefined): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: updateCaseBrowserSettings(caseDraft, browser) });
  }
}

/*
Updates or clears accessibility overrides for one case document.
---
Inputs: A case-reference path and optional accessibility settings.
---
Output: An immutable case-draft collection update.
*/
function changeCaseAccessibilitySettings(path: string, accessibility: AccessibilitySettingsDraft | undefined): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: updateCaseAccessibilitySettings(caseDraft, accessibility) });
  }
}

/*
Updates or clears a step-timeout override for one case document.
---
Inputs: A case-reference path and optional timeout override.
---
Output: An immutable case-draft collection update.
*/
function changeCaseTimeout(path: string, timeout: unknown | undefined): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: updateCaseTimeout(caseDraft, timeout) });
  }
}

/*
Updates ordered step data for one selected case document.
---
Inputs: A case-reference path and replacement raw steps.
---
Output: An immutable case-draft collection update.
*/
function changeCaseSteps(path: string, steps: unknown[]): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: { ...caseDraft, steps } });
  }
}

/*
Removes one step from a case document.
---
Inputs: A case-reference path and the selected step index.
---
Output: An immutable case-draft collection update without that step.
*/
function removeCaseStep(path: string, index: number): void {
  const caseDraft = props.caseDrafts[path];
  if (caseDraft !== undefined) {
    emit('update:case-drafts', { ...props.caseDrafts, [path]: { ...caseDraft, steps: caseDraft.steps.filter((_, candidateIndex) => candidateIndex !== index) } });
  }
}

/*
Selects the case document associated with a clicked plan reference.
---
Inputs: A case-reference path selected in the case-reference panel.
---
Output: The matching case details become visible.
*/
function selectCase(path: string): void {
  const index = props.plan.cases.findIndex((reference) => reference.path === path);
  if (index < 0) {
    return;
  }
  selectedCasePath.value = path;
  void router.push({ name: 'case', params: { cardIndex: index } });
}

/*
Opens a confirmation modal before removing a case reference.
---
Inputs: The index of the case reference selected for removal.
---
Output: A pending removal confirmation.
*/
function requestReferenceRemoval(index: number): void {
  confirmation.value = { kind: 'remove-reference', index };
}

/*
Marks shared plan validation as explicitly requested.
---
Inputs: The plan-details validation request.
---
Output: Enables validation feedback in child components.
*/
function requestPlanValidation(): void {
  validationRequested.value = true;
}

/*
Opens the dialog used to collect a new plan identifier.
---
Inputs: A New plan action.
---
Output: A visible new-plan dialog.
*/
function requestNewPlan(): void {
  newPlanDialogOpen.value = true;
}

/*
Opens the browser file chooser for a portable ZIP bundle.
---
Inputs: An Import action from the plan toolbar.
---
Output: A browser-managed ZIP-file selection request.
*/
function requestImport(): void {
  importInput.value?.click();
}

/*
Reads a selected ZIP candidate before any active editor data is changed.
---
Inputs: The file-input change event and its optional selected file.
---
Output: Import issues or a replacement confirmation for a valid candidate.
*/
async function importSelectedFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.item(0);
  input.value = '';
  if (file === null || file === undefined) {
    return;
  }
  const result = await readPortableBundleFile(file);
  if (!result.valid) {
    bundleIssues.value = {
      messages: [...new Set(result.issues.map(getImportIssueMessage))],
      message: t('editor.importFailed'),
      title: t('editor.importErrorTitle'),
    };
    return;
  }
  bundleIssues.value = undefined;
  confirmation.value = { bundle: result.draft, kind: 'import-bundle' };
}

/*
Prepares a valid portable bundle for browser download without changing editor state.
---
Inputs: An Export action from the plan toolbar.
---
Output: An export event or a blocking validation dialog for an invalid draft.
*/
function requestExport(): void {
  const result = preparePortableBundleExport({ cases: props.caseDrafts, plan: props.plan });
  if (!result.valid) {
    bundleIssues.value = {
      messages: [...new Set(result.issues.map(getExportIssueMessage))],
      message: t('editor.exportFailed'),
      title: t('editor.exportErrorTitle'),
    };
    return;
  }
  pendingExportBundle.value = result.bundle;
}

/*
Starts a browser download using the filename confirmed in the export dialog.
---
Inputs: The author-selected portable ZIP filename.
---
Output: An export event for the prepared bundle and a cleared pending dialog.
*/
function downloadExport(filename: string): void {
  if (pendingExportBundle.value === undefined) {
    return;
  }
  emit('export', { ...pendingExportBundle.value, filename });
  pendingExportBundle.value = undefined;
}

/*
Replaces the active editor bundle with a validated imported candidate.
---
Inputs: A detached bundle produced by the portable bundle reader.
---
Output: An imported-bundle event and cleared explicit validation state.
*/
function importBundle(bundle: { cases: Record<string, CaseDraft>; plan: PlanDraft }): void {
  resetPlanPanels();
  emit('import-bundle', bundle);
  validationRequested.value = false;
}

/*
Chooses localized wording for one portable-import issue.
---
Inputs: A codec or shared-contract validation issue.
---
Output: A localized author-facing description of the rejected candidate.
*/
function getImportIssueMessage(issue: ValidationIssue): string {
  if (issue.keyword === 'invalidArchive' || issue.keyword === 'readFailure') {
    return t('editor.importUnreadable');
  }
  if (issue.keyword === 'invalidJson') {
    return t('editor.importInvalidJson');
  }
  if (issue.keyword === 'missingReference') {
    return t('editor.importMissingReference');
  }
  if (issue.keyword === 'duplicateReference' || issue.keyword === 'ambiguousMatch') {
    return t('editor.importDuplicateReference');
  }
  return t('editor.importInvalidDocument');
}

/*
Chooses localized wording for one invalid export condition.
---
Inputs: A shared-contract validation issue from export preparation.
---
Output: A localized author-facing description of the blocked download.
*/
function getExportIssueMessage(issue: ValidationIssue): string {
  if (issue.keyword === 'missingReference') {
    return t('editor.exportMissingReference');
  }
  return t('editor.exportInvalidDocument');
}

/*
Requests replacement of the active bundle after collecting a plan identifier.
---
Inputs: A non-empty identifier from the new-plan dialog.
---
Output: An immediate new-plan event or a replacement confirmation.
*/
function createNewPlan(id: string): void {
  newPlanDialogOpen.value = false;
  if (hasUnexportedChanges.value) {
    confirmation.value = { id, kind: 'new-plan' };
    return;
  }
  resetPlanPanels();
  emit('new-plan', id);
}

/*
Applies the action accepted in the active confirmation modal.
---
Inputs: The pending confirmation action.
---
Output: A removed reference, replacement bundle, or new plan.
*/
function confirmAction(): void {
  const action = confirmation.value;
  confirmation.value = undefined;
  if (action?.kind === 'remove-reference' && action.index !== undefined) {
    const path = props.plan.cases[action.index]?.path;
    emit('update:plan', removeCaseReference(props.plan, action.index));
    if (path !== undefined) {
      delete casePanels[path];
      const { [path]: _, ...remainingCases } = props.caseDrafts;
      emit('update:case-drafts', remainingCases);
    }
  }
  if (action?.kind === 'new-plan' && action.id !== undefined) {
    resetPlanPanels();
    emit('new-plan', action.id);
  }
  if (action?.kind === 'import-bundle' && action.bundle !== undefined) {
    importBundle(action.bundle);
  }
}

/*
Clears the pending confirmation without changing the plan.
---
Inputs: A cancellation from the confirmation modal.
---
Output: No draft change.
*/
function cancelConfirmation(): void {
  confirmation.value = undefined;
}
</script>

<template>
  <div
    class="btn-toolbar flex-wrap gap-2 my-3"
    role="toolbar"
    :aria-label="t('editor.planActions')"
  >
    <div
      class="btn-group"
      role="group"
      :aria-label="t('editor.planActions')"
    >
      <IconOnlyButton
        class="btn btn-outline-secondary"
        icon="fa-solid fa-sparkles"
        :label="t('editor.new')"
        @click="requestNewPlan"
      />
    </div>
    <div
      class="btn-group"
      role="group"
      :aria-label="t('editor.planActions')"
    >
      <IconOnlyButton
        class="btn btn-outline-secondary"
        icon="fa-solid fa-upload"
        :label="t('editor.import')"
        @click="requestImport"
      />
      <IconOnlyButton
        class="btn btn-outline-secondary"
        icon="fa-solid fa-download"
        :label="t('editor.export')"
        @click="requestExport"
      />
      <IconOnlyButton
        class="btn btn-outline-secondary"
        icon="fa-solid fa-ballot-check"
        :label="t('editor.validate')"
        @click="requestPlanValidation"
      />
    </div>
    <div
      class="btn-group"
      role="group"
      :aria-label="t('editor.planActions')"
    >
      <IconOnlyButton
        v-if="editing"
        class="btn btn-outline-secondary"
        icon="fa-solid fa-eye"
        :label="t('editor.viewMode')"
        @click="setEditing(false)"
      />
      <IconOnlyButton
        v-if="!editing"
        class="btn btn-outline-secondary"
        icon="fa-solid fa-pen"
        :label="t('editor.editMode')"
        @click="setEditing(true)"
      />
    </div>
    <input
      ref="importInput"
      class="d-none"
      type="file"
      accept=".zip,application/zip"
      @change="importSelectedFile"
    />
  </div>
  <PlanPage
    v-if="route.name === 'plan'"
    :key="route.fullPath"
    :case-drafts="caseDrafts"
    :editing="editing"
    :plan="plan"
    :selected-case-path="selectedCasePath"
    :validation-issues="validationIssues"
    :validation-requested="validationRequested"
    @add="addReference"
    @create:shared-steps="addSharedSteps"
    @remove:shared-steps="removeSharedGroup"
    @move="moveReference"
    @remove="requestReferenceRemoval"
    @remove:step="removeCaseStep"
    @select="selectCase"
    @update="changeReference"
    @update:accessibility="changeCaseAccessibilitySettings"
    @update:browser="changeCaseBrowserSettings"
    @update:case-id="changeCaseId"
    @update:defaults="changeCaseDefaults"
    @update:plan-accessibility="changePlanAccessibilitySettings"
    @update:plan-browser="changePlanBrowserSettings"
    @update:plan-defaults="changePlanDefaults"
    @update:plan-timeout="changePlanTimeout"
    @update:plan-variable="changePlanVariable"
    @remove:plan-variable="removeVariable"
    @select:plan-variable="selectVariable"
    @update:steps="changeCaseSteps"
    @update:timeout="changeCaseTimeout"
    @validate="requestPlanValidation"
  />
  <SharedStepsPage
    v-else-if="route.name === 'shared-steps' && Object.hasOwn(plan.sharedSteps ?? {}, String(route.params.sharedStepsId))"
    :case-drafts="caseDrafts"
    :id="String(route.params.sharedStepsId)"
    :editing="editing"
    :description="plan.sharedStepsDescriptions?.[String(route.params.sharedStepsId)] ?? ''"
    :locale="plan.defaults.locale"
    :plan="plan"
    :steps="plan.sharedSteps![String(route.params.sharedStepsId)]!"
    :variables="plan.variables ?? {}"
    @apply:details="applySharedGroupDetails"
    @update:steps="changeSharedSteps"
  />
  <StepPage
    v-else-if="(route.name === 'shared-step' || route.name === 'shared-step-locator' || route.name === 'shared-wait') && Object.hasOwn(plan.sharedSteps ?? {}, String(route.params.sharedStepsId))"
    :key="route.fullPath"
    :case-count="0"
    :case-drafts="sharedStepDrafts"
    :case-index="0"
    case-path="shared"
    :editing="editing"
    :plan-accessibility="plan.defaults.accessibility"
    :plan-browser="plan.defaults.browser"
    :plan-locale="plan.defaults.locale"
    :plan-timeout="plan.defaults.timeout"
    :plan-variables="plan.variables ?? {}"
    :shared-steps-id="String(route.params.sharedStepsId)"
    @update:steps="(_path, steps) => changeSharedSteps(steps)"
  />
  <component
    v-else-if="route.name === 'variable' && selectedVariable !== undefined"
    :is="selectedVariablePage"
    :definition="selectedVariable"
    :editing="editing"
    :name="String(route.params.variableName)"
    :plan="plan"
    :case-drafts="caseDrafts"
    @update="changeSelectedVariable"
  />
  <CasePage
    v-else-if="route.name === 'case' && selectedCaseReference"
    :key="route.fullPath"
    :case-count="plan.cases.length"
    :case-drafts="caseDrafts"
    :case-index="selectedCaseIndex"
    :case-path="selectedCaseReference.path"
    :editing="editing"
    :plan-accessibility="plan.defaults.accessibility"
    :plan-browser="plan.defaults.browser"
    :plan-locale="plan.defaults.locale"
    :plan-variables="plan.variables ?? {}"
    :shared-groups="plan.sharedSteps ?? {}"
    :plan-timeout="plan.defaults.timeout"
    @extract:steps="extractCaseSteps"
    @move="moveReference"
    @remove="requestReferenceRemoval"
    @remove:step="removeCaseStep"
    @select="selectCase"
    @update:accessibility="changeCaseAccessibilitySettings"
    @update:browser="changeCaseBrowserSettings"
    @update:case-id="changeCaseId"
    @update:defaults="changeCaseDefaults"
    @update:notifications="changeCaseNotifications"
    @update:steps="changeCaseSteps"
    @update:timeout="changeCaseTimeout"
  />
  <StepPage
    v-else-if="(route.name === 'step' || route.name === 'step-locator' || route.name === 'wait') && selectedCaseReference"
    :key="route.fullPath"
    :case-count="plan.cases.length"
    :case-drafts="caseDrafts"
    :case-index="selectedCaseIndex"
    :case-path="selectedCaseReference.path"
    :editing="editing"
    :plan-accessibility="plan.defaults.accessibility"
    :plan-browser="plan.defaults.browser"
    :plan-locale="plan.defaults.locale"
    :plan-variables="plan.variables ?? {}"
    :shared-groups="plan.sharedSteps ?? {}"
    :plan-timeout="plan.defaults.timeout"
    @update:steps="changeCaseSteps"
  />
  <ConfirmationModal
    v-if="confirmation"
    :cancel-label="t('editor.cancel')"
    :confirm-label="confirmation.kind === 'remove-reference' ? t('editor.removeCaseReference') : confirmation.kind === 'new-plan' ? t('editor.create') : t('editor.import')"
    :message="confirmation.kind === 'remove-reference' ? t('editor.removeCaseReferenceConfirmation') : confirmation.kind === 'new-plan' ? t('editor.newPlanConfirmation') : t('editor.importConfirmation')"
    :title="t('editor.confirmationTitle')"
    @cancel="cancelConfirmation"
    @confirm="confirmAction"
  />
  <BundleIssuesModal
    v-if="bundleIssues"
    :close-label="t('editor.close')"
    :issues="bundleIssues.messages"
    :message="bundleIssues.message"
    :title="bundleIssues.title"
    @close="bundleIssues = undefined"
  />
  <ExportBundleDialog
    v-if="pendingExportBundle"
    :suggested-filename="pendingExportBundle.filename"
    @close="pendingExportBundle = undefined"
    @download="downloadExport"
  />
  <NewPlanDialog
    v-if="newPlanDialogOpen"
    @close="newPlanDialogOpen = false"
    @create="createNewPlan"
  />
</template>

<style scoped>
</style>
