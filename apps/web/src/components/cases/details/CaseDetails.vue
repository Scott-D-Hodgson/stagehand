<script setup lang="ts">
import AcronymText from '../../controls/AcronymText.vue';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import { computed, inject, onBeforeUnmount, reactive, ref, toRaw, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import { validateCase, type ValidationIssue } from '@stagehand/plan-schema';
import { defaultAccessibilitySettings, defaultPlanBrowserSettings, type AccessibilitySettingsDraft, type CaseBrowserSettingsDraft, type CaseDefaultsUpdate, type CaseDraft, type PlanBrowserSettingsDraft } from '../../../services/planDraftService';
import AccessibilityTagSelector from '../../controls/AccessibilityTagSelector.vue';
import ConfirmationModal from '../../controls/dialogs/ConfirmationModal.vue';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import { showAppliedChanges } from '../../../modules/feedback/applyFeedback';
import { createCasePanelState, type CasePanelState } from '../models/casePanelState';
import { countCaseSteps } from '../../../services/sharedStepsService';

interface CaseBrowserFormSettings {
  timeZone?: string;
  type?: 'chromium';
  viewport: {
    height: number | string;
    width: number | string;
  };
}

interface CaseBrowserFormSettingsUpdate {
  timeZone?: string;
  type?: 'chromium';
  viewport?: Partial<CaseBrowserFormSettings['viewport']>;
}

const props = defineProps<{
  caseDrafts: Record<string, CaseDraft>;
  caseCount: number;
  caseIndex: number;
  casePath: string;
  casePaths?: string[];
  editing: boolean;
  expanded: boolean;
  planAccessibility: AccessibilitySettingsDraft | undefined;
  planBrowser: PlanBrowserSettingsDraft | undefined;
  planLocale: string;
  planTimeout: unknown;
  sharedGroups?: Record<string, unknown[]>;
}>();

const emit = defineEmits<{
  'move-reference': [options: { direction: -1 | 1; index: number }];
  'remove-reference': [index: number];
  'select-reference': [path: string];
  'update:accessibility': [path: string, accessibility: AccessibilitySettingsDraft | undefined];
  'update:browser': [path: string, browser: CaseBrowserSettingsDraft | undefined];
  'update:case-id': [path: string, id: string];
  'update:defaults': [path: string, values: CaseDefaultsUpdate];
  'update:notifications': [path: string, notifications: { ifttt: { event: string; keyEnv: string } } | undefined];
  'update:timeout': [path: string, timeout: unknown | undefined];
}>();

const { t } = useTranslation();
const route = useRoute();
const router = useRouter();

/*
Determines the case currently addressed by this page.
---
Inputs: The case draft collection and active case path.
---
Output: The selected case draft, when present.
*/
const selectedCase = computed(
  () => props.caseDrafts[props.casePath]
);

/*
Counts authored and resolvable expanded steps for the current Case.
---
Inputs: The Case steps and plan shared-step groups.
---
Output: Counts for the Steps accordion heading.
*/
const stepCounts = computed(
  () => countCaseSteps(selectedCase.value?.steps ?? [], props.sharedGroups ?? {})
);
const casePanels = inject<Record<string, CasePanelState>>('stagehandCasePanels', reactive({}));
watch([() => props.casePath, () => casePanels[props.casePath]], ([path, panels]) => {
  if (panels === undefined) casePanels[path] = createCasePanelState();
}, { immediate: true, flush: 'sync' });

/*
Finds the accordion state for the current Case.
---
Inputs: The selected Case path and active plan's panel states.
---
Output: The current Case's independently controlled sections.
*/
const openPanels = computed(
  () => casePanels[props.casePath]!
);
const browserSettingsWereBlurred = ref(false);
const timeoutWasBlurred = ref(false);
const formCaseId = ref('');
const formCasePath = ref('');
const casePathWasBlurred = ref(false);
const formCaseName = ref('');
const formCaseDescription = ref('');
const formTimeout = ref<unknown>();
const formRetryCount = ref<number | string>(0);
const retryCountWasBlurred = ref(false);
const caseIdWasBlurred = ref(false);
const caseNameWasBlurred = ref(false);
const caseDescriptionWasBlurred = ref(false);
const pendingNavigation = ref<string>();
const pendingPanel = ref<'notifications'>();
const notificationEnabled = ref(false);
const notificationEvent = ref('');
const notificationKeyEnv = ref('');
const notificationEventBlurred = ref(false);
const notificationKeyBlurred = ref(false);

/*
Checks the IFTTT event name against the Case contract.
---
Inputs: The local event field.
---
Output: Whether the event name is valid.
*/
const notificationEventValid = computed(
  () => /^[A-Za-z0-9_-]+$/.test(notificationEvent.value)
);

/*
Checks the environment-variable name against the Case contract.
---
Inputs: The local environment-variable name.
---
Output: Whether the name is valid.
*/
const notificationKeyValid = computed(
  () => /^[A-Za-z_][A-Za-z0-9_]*$/.test(notificationKeyEnv.value)
);

/*
Detects unapplied notification changes.
---
Inputs: The saved configuration and local form.
---
Output: Whether the notification form has changed.
*/
const hasUnappliedNotifications = computed(
  () => {
    const saved = selectedCase.value?.settings?.notifications?.ifttt;
    return notificationEnabled.value !== (saved !== undefined) || (notificationEnabled.value && (notificationEvent.value !== (saved?.event ?? '') || notificationKeyEnv.value !== (saved?.keyEnv ?? '')));
  }
);

/*
Checks whether the local notification form can be applied.
---
Inputs: Enablement and both local field validations.
---
Output: Whether the pending configuration is valid.
*/
const notificationsValid = computed(
  () => !notificationEnabled.value || (notificationEventValid.value && notificationKeyValid.value)
);
watch([editorFeatures, hasUnappliedNotifications], ([features, dirty]) => {
  if (!features.overrides) {
    openPanels.value.overrides = false;
  }
  if (!features.browser) {
    openPanels.value.browser = false;
  }
  if (!features.accessibility) {
    openPanels.value.accessibility = false;
  }
  if (!features.notifications && !dirty) {
    openPanels.value.notifications = false;
  }
});

/*
Restores the notification form from the selected Case.
---
Inputs: The saved Case settings.
---
Output: Local form fields and cleared validation visibility.
*/
function resetNotificationForm(): void {
  const saved = selectedCase.value?.settings?.notifications?.ifttt;
  notificationEnabled.value = saved !== undefined;
  notificationEvent.value = saved?.event ?? '';
  notificationKeyEnv.value = saved?.keyEnv ?? '';
  notificationEventBlurred.value = false;
  notificationKeyBlurred.value = false;
}

/*
Applies a valid notification configuration to the selected Case.
---
Inputs: The local notification form and selected Case path.
---
Output: One Case update and an applied-changes acknowledgement.
*/
function applyNotifications(): void {
  if (!props.casePath || !notificationsValid.value || !hasUnappliedNotifications.value) {
    return;
  }
  emit('update:notifications', props.casePath, notificationEnabled.value ? { ifttt: { event: notificationEvent.value, keyEnv: notificationKeyEnv.value } } : undefined);
  showAppliedChanges();
}
let navigationConfirmed = false;

/*
Determines the browser settings inherited from the plan.
---
Inputs: Default browser settings and the optional plan browser settings.
---
Output: Complete plan browser settings.
*/
const effectivePlanBrowser = computed<PlanBrowserSettingsDraft>(
  () => ({
    ...defaultPlanBrowserSettings,
    ...props.planBrowser,
    viewport: {
      ...defaultPlanBrowserSettings.viewport,
      ...props.planBrowser?.viewport,
    },
  })
);

/*
Determines the selected case browser override.
---
Inputs: The selected case settings.
---
Output: The browser override, when configured.
*/
const caseBrowserSettings = computed(
  () => selectedCase.value?.settings?.browser
);
const formBrowserSettings = ref<CaseBrowserFormSettings | undefined>();

/*
Determines whether the selected case overrides plan browser settings.
---
Inputs: The selected case browser settings.
---
Output: Whether a browser override exists.
*/
const hasBrowserOverride = computed(
  () => caseBrowserSettings.value !== undefined
);

/*
Determines validation issues for selected case browser settings.
---
Inputs: The selected case draft.
---
Output: Browser-setting validation issues.
*/
const caseBrowserIssues = computed<ValidationIssue[]>(
  () => {
    if (selectedCase.value === undefined) {
      return [];
    }
    const validation = validateCase(selectedCase.value);
    return validation.valid ? [] : validation.issues.filter((issue) => issue.path.startsWith('/settings/browser'));
  }
);

/*
Determines whether case browser validation feedback is visible.
---
Inputs: Case browser issues and blur state.
---
Output: Whether browser feedback should be shown.
*/
const shouldShowCaseBrowserIssues = computed(
  () => caseBrowserIssues.value.length > 0 && browserSettingsWereBlurred.value
);

/*
Determines time-zone issues for selected case browser settings.
---
Inputs: Case browser validation issues.
---
Output: Time-zone-specific validation issues.
*/
const caseTimeZoneIssues = computed(
  () => caseBrowserIssues.value.filter((issue) => issue.path === '/settings/browser/timeZone')
);

/*
Determines accessibility settings inherited from the plan.
---
Inputs: Default accessibility settings and plan accessibility settings.
---
Output: Complete inherited accessibility settings.
*/
const effectivePlanAccessibility = computed<AccessibilitySettingsDraft>(
  () => ({ ...defaultAccessibilitySettings, ...props.planAccessibility })
);

/*
Determines the selected case accessibility override.
---
Inputs: The selected case settings.
---
Output: The accessibility override, when configured.
*/
const caseAccessibilitySettings = computed(
  () => selectedCase.value?.settings?.accessibility
);
const formAccessibilitySettings = ref<AccessibilitySettingsDraft | undefined>();

/*
Determines whether the selected case overrides plan accessibility settings.
---
Inputs: The selected case accessibility settings.
---
Output: Whether an accessibility override exists.
*/
const hasAccessibilityOverride = computed(
  () => caseAccessibilitySettings.value !== undefined
);

/*
Determines the selected case timeout override.
---
Inputs: The selected case settings.
---
Output: The timeout override, when configured.
*/
const caseTimeout = computed(
  () => selectedCase.value?.settings?.timeout
);

/*
Determines whether the selected case overrides the plan timeout.
---
Inputs: The selected case timeout.
---
Output: Whether a timeout override exists.
*/
const hasTimeoutOverride = computed(
  () => caseTimeout.value !== undefined
);

/*
Determines the timeout inherited from the plan.
---
Inputs: The optional plan timeout.
---
Output: The configured timeout or the 30,000 ms default.
*/
const effectivePlanTimeout = computed(
  () => typeof props.planTimeout === 'number' ? props.planTimeout : 30_000
);

/*
Determines validation issues for the selected case timeout.
---
Inputs: The selected case draft.
---
Output: Timeout-specific validation issues.
*/
const caseTimeoutIssues = computed<ValidationIssue[]>(
  () => {
    if (selectedCase.value === undefined) {
      return [];
    }
    const validation = validateCase(selectedCase.value);
    return validation.valid ? [] : validation.issues.filter((issue) => issue.path === '/settings/timeout');
  }
);

/*
Determines whether case timeout validation feedback is visible.
---
Inputs: Case timeout issues and blur state.
---
Output: Whether timeout feedback should be shown.
*/
const shouldShowCaseTimeoutIssues = computed(
  () => caseTimeoutIssues.value.length > 0 && timeoutWasBlurred.value
);

/*
Determines whether the local case ID form is valid.
---
Inputs: The case ID form value.
---
Output: Whether the case ID is non-empty.
*/
const isFormCaseIdValid = computed(
  () => formCaseId.value.trim() !== ''
);

/*
Checks whether the Case reference path is non-empty and unique.
---
Inputs: The local path, current path, and other Case references.
---
Output: Whether the path can be applied.
*/
const isFormCasePathValid = computed(
  () => Boolean(formCasePath.value.trim()) && (formCasePath.value.trim() === props.casePath || (!(props.casePaths ?? []).includes(formCasePath.value.trim()) && !Object.hasOwn(props.caseDrafts, formCasePath.value.trim())))
);

/*
Determines whether the Case retry count is valid.
---
Inputs: The local retry-count value.
---
Output: Whether it is a non-negative safe integer.
*/
const isFormRetryCountValid = computed(
  () => typeof formRetryCount.value === 'number' && Number.isSafeInteger(formRetryCount.value) && formRetryCount.value >= 0
);

/*
Determines whether the Case default form contains unapplied changes.
---
Inputs: The local default fields and selected Case.
---
Output: Whether leaving would discard a local change.
*/
const hasUnappliedDefaults = computed(
  () => selectedCase.value !== undefined && (formCasePath.value !== props.casePath || formCaseId.value !== selectedCase.value.id || formCaseName.value !== (selectedCase.value.name ?? '') || formCaseDescription.value !== (selectedCase.value.description ?? '') || formRetryCount.value !== (selectedCase.value.settings?.retryCount ?? 0))
);

/*
Determines whether the local timeout form value is valid.
---
Inputs: The optional timeout form value.
---
Output: Whether the value is omitted or a positive integer.
*/
const isFormTimeoutValid = computed(
  () => formTimeout.value === undefined || (typeof formTimeout.value === 'number' && Number.isInteger(formTimeout.value) && formTimeout.value >= 1)
);

/*
Determines whether local browser settings are valid.
---
Inputs: The optional browser viewport form values.
---
Output: Whether absent settings or positive dimensions are supplied.
*/
const isFormBrowserSettingsValid = computed(
  () => formBrowserSettings.value === undefined || (isPositiveViewportValue(formBrowserSettings.value.viewport.width) && isPositiveViewportValue(formBrowserSettings.value.viewport.height))
);

/*
Determines whether invalid case browser settings should show feedback.
---
Inputs: Browser blur state and browser form validity.
---
Output: Whether browser feedback should be shown.
*/
const shouldShowFormBrowserSettingsIssues = computed(
  () => browserSettingsWereBlurred.value && !isFormBrowserSettingsValid.value
);

/*
Determines whether the case browser viewport width is invalid.
---
Inputs: The optional browser width form value.
---
Output: Whether the width must be corrected.
*/
const hasInvalidFormViewportWidth = computed(
  () => formBrowserSettings.value !== undefined && !isPositiveViewportValue(formBrowserSettings.value.viewport.width)
);

/*
Determines whether the case browser viewport height is invalid.
---
Inputs: The optional browser height form value.
---
Output: Whether the height must be corrected.
*/
const hasInvalidFormViewportHeight = computed(
  () => formBrowserSettings.value !== undefined && !isPositiveViewportValue(formBrowserSettings.value.viewport.height)
);

watch([() => props.casePath, () => selectedCase.value?.id, () => selectedCase.value?.settings?.retryCount, () => selectedCase.value?.name, () => selectedCase.value?.description], ([path, id, retryCount, name, description]) => {
  formCasePath.value = path;
  casePathWasBlurred.value = false;
  formCaseId.value = id ?? '';
  formCaseName.value = name ?? '';
  formCaseDescription.value = description ?? '';
  formRetryCount.value = retryCount === undefined ? 0 : typeof retryCount === 'number' || typeof retryCount === 'string' ? retryCount : '';
  retryCountWasBlurred.value = false;
}, { immediate: true });

watch(selectedCase, (caseDraft) => {
  formTimeout.value = caseDraft?.settings?.timeout;
  formBrowserSettings.value = caseDraft?.settings?.browser === undefined ? undefined : createCaseBrowserFormSettings(caseDraft.settings.browser);
  formAccessibilitySettings.value = caseDraft?.settings?.accessibility === undefined ? undefined : structuredClone(toRaw(caseDraft.settings.accessibility));
  resetNotificationForm();
}, { immediate: true });

/*
Determines whether a Case form contains unapplied changes.
---
Inputs: The current local forms and the saved Case settings.
---
Output: Whether leaving the browser page would discard edits.
*/
const hasUnappliedCaseForms = computed(
  () => route.name === 'case' && selectedCase.value !== undefined && (hasUnappliedDefaults.value || hasUnappliedNotifications.value || formTimeout.value !== caseTimeout.value || JSON.stringify(formBrowserSettings.value) !== JSON.stringify(caseBrowserSettings.value === undefined ? undefined : createCaseBrowserFormSettings(caseBrowserSettings.value)) || JSON.stringify(formAccessibilitySettings.value) !== JSON.stringify(caseAccessibilitySettings.value))
);

/*
Requests the browser's confirmation before leaving with unapplied Case edits.
---
Inputs: A browser page-unload event.
---
Output: A native leave-page prompt when a Case form is dirty.
*/
function confirmCaseUnload(event: BeforeUnloadEvent): void {
  event.preventDefault();
  event.returnValue = '';
}

watch(hasUnappliedCaseForms, (dirty) => {
  if (dirty) {
    window.addEventListener('beforeunload', confirmCaseUnload);
  } else {
    window.removeEventListener('beforeunload', confirmCaseUnload);
  }
}, { immediate: true });
onBeforeUnmount(() => window.removeEventListener('beforeunload', confirmCaseUnload));

/*
Emits a changed case identifier for the selected case document.
---
Inputs: Raw identifier text entered by the author.
---
Output: A case-ID update for the owning plan bundle.
*/
function changeCaseId(id: string): void {
  formCaseId.value = id;
}

/*
Applies the valid Case Default form to the active case draft.
---
Inputs: The local identifier, metadata, and retry count.
---
Output: One persisted case-ID update.
*/
function applyCaseId(): void {
  if (!props.casePath || !isFormCasePathValid.value || !isFormCaseIdValid.value || !formCaseName.value.trim() || !formCaseDescription.value.trim() || !isFormRetryCountValid.value || typeof formRetryCount.value !== 'number' || !hasUnappliedDefaults.value) {
    return;
  }
  const name = formCaseName.value.trim() === '' ? undefined : formCaseName.value;
  const description = formCaseDescription.value.trim() === '' ? undefined : formCaseDescription.value;
  formCaseName.value = name ?? '';
  formCaseDescription.value = description ?? '';
  emit('update:defaults', props.casePath, { id: formCaseId.value, retryCount: formRetryCount.value, name, description, referencePath: formCasePath.value.trim() });
  showAppliedChanges();
}

/*
Toggles a Case section while protecting unapplied notification changes.
---
Inputs: The requested panel.
---
Output: An independently toggled section or a discard confirmation.
*/
function selectDetailsPanel(panel: keyof typeof openPanels.value): void {
  if (panel === 'notifications' && openPanels.value.notifications && hasUnappliedNotifications.value) {
    pendingPanel.value = panel;
    return;
  }
  openPanels.value[panel] = !openPanels.value[panel];
}

/*
Discards the Case default form and continues the pending transition.
---
Inputs: A confirmed panel or route change.
---
Output: Restored form values and the requested transition.
*/
function discardUnappliedDefaults(): void {
  resetNotificationForm();
  if (pendingPanel.value !== undefined) {
    openPanels.value[pendingPanel.value] = false;
    pendingPanel.value = undefined;
    return;
  }
  formCaseId.value = selectedCase.value?.id ?? '';
  formCasePath.value = props.casePath;
  casePathWasBlurred.value = false;
  formCaseName.value = selectedCase.value?.name ?? '';
  formCaseDescription.value = selectedCase.value?.description ?? '';
  const retryCount = selectedCase.value?.settings?.retryCount;
  formRetryCount.value = retryCount === undefined ? 0 : typeof retryCount === 'number' || typeof retryCount === 'string' ? retryCount : '';
  retryCountWasBlurred.value = false;
  const destination = pendingNavigation.value;
  pendingNavigation.value = undefined;
  if (destination !== undefined) {
    navigationConfirmed = true;
    void router.push(destination);
  }
}

const removeNavigationGuard = router.beforeEach((to) => {
  if (navigationConfirmed || route.name !== 'case' || !props.editing || (!hasUnappliedDefaults.value && !hasUnappliedNotifications.value)) {
    navigationConfirmed = false;
    return true;
  }
  pendingNavigation.value = to.fullPath;
  return false;
});
onBeforeUnmount(removeNavigationGuard);

/*
Creates or removes the current case browser override.
---
Inputs: The override checkbox state.
---
Output: A case-browser update using copied plan values or no override.
*/
function changeBrowserOverride(enabled: boolean): void {
  browserSettingsWereBlurred.value = false;
  if (!enabled) {
    formBrowserSettings.value = undefined;
    return;
  }
  formBrowserSettings.value = createCaseBrowserFormSettings(effectivePlanBrowser.value);
}

/*
Updates one explicit case browser override while retaining its other fields.
---
Inputs: A partial case-browser settings replacement.
---
Output: A replacement browser override for the selected case.
*/
function changeCaseBrowserSettings(settings: CaseBrowserFormSettingsUpdate): void {
  if (formBrowserSettings.value === undefined) {
    return;
  }
  formBrowserSettings.value = {
    ...formBrowserSettings.value,
    ...settings,
    viewport: {
      ...formBrowserSettings.value.viewport,
      ...settings.viewport,
    },
  };
}

/*
Creates browser form fields with concrete editable viewport values.
---
Inputs: Raw case or inherited plan browser settings.
---
Output: Browser form data with numeric or textual viewport fields.
*/
function createCaseBrowserFormSettings(settings: CaseBrowserSettingsDraft | PlanBrowserSettingsDraft): CaseBrowserFormSettings {
  return {
    timeZone: settings.timeZone,
    type: settings.type,
    viewport: {
      height: readViewportField(settings.viewport?.height),
      width: readViewportField(settings.viewport?.width),
    },
  };
}

/*
Narrows one raw viewport field for an editable number control.
---
Inputs: An unvalidated viewport dimension.
---
Output: A number or raw text, defaulting to empty text when unsupported.
*/
function readViewportField(value: unknown): number | string {
  return typeof value === 'number' || typeof value === 'string' ? value : '';
}

/*
Determines whether one editable viewport dimension is valid.
---
Inputs: A numeric or textual viewport form value.
---
Output: Whether the value is a positive number.
*/
function isPositiveViewportValue(value: number | string): boolean {
  return typeof value === 'number' && value >= 1;
}

/*
Applies the local case browser form to the active case draft.
---
Inputs: An optional valid case browser override.
---
Output: One persisted case browser update.
*/
function applyCaseBrowserSettings(): void {
  if (!props.casePath || (formBrowserSettings.value !== undefined && (!isPositiveViewportValue(formBrowserSettings.value.viewport.width) || !isPositiveViewportValue(formBrowserSettings.value.viewport.height)))) {
    return;
  }
  emit('update:browser', props.casePath, formBrowserSettings.value);
}

/*
Creates or removes the current case accessibility override.
---
Inputs: The override checkbox state.
---
Output: A case-accessibility update using copied plan values or no override.
*/
function changeAccessibilityOverride(enabled: boolean): void {
  if (!enabled) {
    formAccessibilitySettings.value = undefined;
    return;
  }
  formAccessibilitySettings.value = structuredClone(toRaw(effectivePlanAccessibility.value));
}

/*
Updates one explicit case accessibility override while retaining its other fields.
---
Inputs: A partial case-accessibility settings replacement.
---
Output: A replacement accessibility override for the selected case.
*/
function changeCaseAccessibilitySettings(settings: Partial<AccessibilitySettingsDraft>): void {
  if (formAccessibilitySettings.value === undefined) {
    return;
  }
  formAccessibilitySettings.value = { ...formAccessibilitySettings.value, ...settings, tags: settings.tags === undefined ? formAccessibilitySettings.value.tags : [...settings.tags] };
}

/*
Applies the local case accessibility form to the active case draft.
---
Inputs: An optional complete accessibility override.
---
Output: One persisted case accessibility update.
*/
function applyCaseAccessibilitySettings(): void {
  if (props.casePath) {
    emit('update:accessibility', props.casePath, formAccessibilitySettings.value);
  }
}

/*
Creates or removes the current case step-timeout override.
---
Inputs: The override checkbox state.
---
Output: A case-timeout update using the plan value or no override.
*/
function changeTimeoutOverride(enabled: boolean): void {
  timeoutWasBlurred.value = false;
  formTimeout.value = enabled ? effectivePlanTimeout.value : undefined;
}

/*
Emits a raw case timeout override from the editor control.
---
Inputs: A timeout number-input event.
---
Output: A numeric timeout or raw empty text for shared validation.
*/
function changeCaseTimeout(event: Event): void {
  const input = event.target as HTMLInputElement;
  formTimeout.value = input.value === '' ? '' : Number(input.value);
}

/*
Applies the valid local case timeout form to the active case draft.
---
Inputs: An omitted or positive whole-number timeout.
---
Output: One persisted case-timeout update.
*/
function applyCaseTimeout(): void {
  timeoutWasBlurred.value = true;
  if (!props.casePath || !isFormTimeoutValid.value) {
    return;
  }
  emit('update:timeout', props.casePath, formTimeout.value);
}

/*
Marks the case timeout field as ready to show shared validation feedback.
---
Inputs: The case timeout blur event.
---
Output: Enables field-level validation feedback.
*/
function validateCaseTimeout(): void {
  timeoutWasBlurred.value = true;
}

/*
Converts a case viewport number-input into raw draft data.
---
Inputs: A viewport number-input event.
---
Output: A numeric value or raw empty text for shared validation.
*/
function readViewportValue(event: Event): number | string {
  const input = event.target as HTMLInputElement;
  return input.value === '' ? '' : Number(input.value);
}

/*
Marks case browser settings as ready for shared validation feedback.
---
Inputs: A blur event from a browser-override control.
---
Output: Enables case browser-settings validation feedback.
*/
function validateBrowserSettings(): void {
  browserSettingsWereBlurred.value = true;
}

/*
Formats case browser-setting validation feedback for the active interface language.
---
Inputs: A shared validation issue, when one applies to a field.
---
Output: A translated field-level message.
*/
function formatBrowserSettingIssue(issue: ValidationIssue | undefined): string {
  if (issue?.message === 'must be >= 1') {
    return t('editor.viewportMinimum');
  }
  return issue?.message ?? '';
}

</script>

<template>
  <h1
    class="h2"
    id="case-details-heading"
  >{{ `${caseIndex + 1}. ${selectedCase?.name ?? selectedCase?.id ?? casePath}` }}<HiddenFeatureWarning
    v-if="!editorFeatures.notifications && selectedCase?.settings?.notifications"
    feature="notifications"
  /></h1>
  <section
    aria-labelledby="case-details-heading"
  >
    <div
      v-if="selectedCase"
      id="case-default-panel"
    >
      <template
        v-if="editing"
      >
        <label
          class="form-label"
          :for="`case-reference-path-${caseIndex}`"
        >{{ t('editor.referencePath') }}</label>
        <input
          v-model="formCasePath"
          :id="`case-reference-path-${caseIndex}`"
          :class="['form-control', { 'is-invalid': casePathWasBlurred && !isFormCasePathValid }]"
          :aria-invalid="casePathWasBlurred && !isFormCasePathValid"
          :aria-describedby="casePathWasBlurred && !isFormCasePathValid ? `case-reference-path-error-${caseIndex}` : undefined"
          required
          @blur="casePathWasBlurred = true"
        />
        <div
          v-if="casePathWasBlurred && !isFormCasePathValid"
          :id="`case-reference-path-error-${caseIndex}`"
          class="invalid-feedback d-block"
        >{{ t(formCasePath.trim() ? 'editor.duplicateCaseReference' : 'editor.caseReferencePathRequired') }}</div>
        <label
          class="form-label mt-3"
          :for="`case-id-${caseIndex}`"
        >
          <span>{{ t('editor.caseIdPrefix') }}</span>
          <abbr
            :title="t('editor.identifierExpansion')"
          >{{ t('editor.identifierAbbreviation') }}</abbr><span>{{ t('editor.caseIdSuffix') }}</span>
        </label>
        <input
          :id="`case-id-${caseIndex}`"
          :class="['form-control', { 'is-invalid': caseIdWasBlurred && !isFormCaseIdValid }]"
          :aria-invalid="caseIdWasBlurred && !isFormCaseIdValid"
          :aria-describedby="caseIdWasBlurred && !isFormCaseIdValid ? `case-id-error-${caseIndex}` : undefined"
          :value="formCaseId"
          required
          @blur="caseIdWasBlurred = true"
          @input="changeCaseId(($event.target as HTMLInputElement).value)"
        />
        <div
          v-if="caseIdWasBlurred && !isFormCaseIdValid"
          :id="`case-id-error-${caseIndex}`"
          class="invalid-feedback d-block"
        >{{ t('editor.caseIdRequired') }}</div>
        <label
          class="form-label mt-3"
          :for="`case-name-${caseIndex}`"
        >{{ t('editor.name') }}</label>
        <input
          v-model="formCaseName"
          :id="`case-name-${caseIndex}`"
          :class="['form-control', { 'is-invalid': caseNameWasBlurred && !formCaseName.trim() }]"
          :aria-invalid="caseNameWasBlurred && !formCaseName.trim()"
          :aria-describedby="caseNameWasBlurred && !formCaseName.trim() ? `case-name-error-${caseIndex}` : undefined"
          required
          @blur="caseNameWasBlurred = true"
        />
        <div
          v-if="caseNameWasBlurred && !formCaseName.trim()"
          :id="`case-name-error-${caseIndex}`"
          class="invalid-feedback d-block"
        >{{ t('editor.caseNameRequired') }}</div>
        <label
          class="form-label mt-3"
          :for="`case-description-${caseIndex}`"
        >{{ t('editor.description') }}</label>
        <textarea
          v-model="formCaseDescription"
          :id="`case-description-${caseIndex}`"
          :class="['form-control', { 'is-invalid': caseDescriptionWasBlurred && !formCaseDescription.trim() }]"
          :aria-invalid="caseDescriptionWasBlurred && !formCaseDescription.trim()"
          :aria-describedby="caseDescriptionWasBlurred && !formCaseDescription.trim() ? `case-description-error-${caseIndex}` : undefined"
          rows="3"
          required
          @blur="caseDescriptionWasBlurred = true"
        ></textarea>
        <div
          v-if="caseDescriptionWasBlurred && !formCaseDescription.trim()"
          :id="`case-description-error-${caseIndex}`"
          class="invalid-feedback d-block"
        >{{ t('editor.descriptionRequired') }}</div>
        <label
          class="form-label mt-3"
          :for="`case-retry-count-${caseIndex}`"
        >{{ t('editor.retryCount') }}</label>
        <input
          :id="`case-retry-count-${caseIndex}`"
          :class="['form-control', { 'is-invalid': retryCountWasBlurred && !isFormRetryCountValid }]"
          :aria-describedby="retryCountWasBlurred && !isFormRetryCountValid ? `case-retry-error-${caseIndex}` : undefined"
          min="0"
          step="1"
          type="number"
          required
          :value="formRetryCount"
          @blur="retryCountWasBlurred = true"
          @input="formRetryCount = ($event.target as HTMLInputElement).value === '' ? '' : Number(($event.target as HTMLInputElement).value)"
        />
        <div
          v-if="retryCountWasBlurred && !isFormRetryCountValid"
          :id="`case-retry-error-${caseIndex}`"
          class="invalid-feedback d-block"
        >{{ t('editor.retryCountInvalid') }}</div>
        <button
          class="btn btn-primary mt-3"
          type="button"
          :disabled="!isFormCasePathValid || !isFormCaseIdValid || !formCaseName.trim() || !formCaseDescription.trim() || !isFormRetryCountValid || !hasUnappliedDefaults"
          @click="applyCaseId"
        >{{ t('editor.apply') }}</button>
      </template>
      <template v-else>
        <div :id="`case-view-default-panel-${caseIndex}`">
          <div>
            <dl class="mb-0">
              <dt><span>{{ t('editor.caseIdPrefix') }}</span><abbr :title="t('editor.identifierExpansion')">{{ t('editor.identifierAbbreviation') }}</abbr><span>{{ t('editor.caseIdSuffix') }}</span></dt>
              <dd>{{ selectedCase.id }}</dd>
              <dt>{{ t('editor.name') }}</dt>
              <dd>{{ selectedCase.name ?? '—' }}</dd>
              <template
                v-if="selectedCase.description"
              >
                <dt>{{ t('editor.description') }}</dt>
                <dd
                  class="text-break"
                  style="white-space: pre-wrap;"
                >{{ selectedCase.description }}</dd>
              </template>
              <dt>{{ t('editor.retryCount') }}</dt>
              <dd>{{ selectedCase.settings?.retryCount ?? 0 }}</dd>
            </dl>
          </div>
        </div>
      </template>
    </div>
    <div
      class="accordion mt-4"
    >
    <div
      class="accordion-item"
    >
      <h2
        id="case-references-heading"
        class="accordion-header"
      >
        <button
          :id="`case-steps-card-${caseIndex}`"
          :class="['accordion-button', { collapsed: !openPanels.steps }]"
          type="button"
          :aria-expanded="openPanels.steps"
          :aria-controls="`case-steps-accordion-${caseIndex}`"
          :aria-describedby="`case-steps-count-${caseIndex}`"
          @click="selectDetailsPanel('steps')"
        >{{ t('editor.steps') }}
          <span
            class="badge text-bg-secondary ms-2"
            aria-hidden="true"
          >{{ stepCounts.authored }}<template
              v-if="stepCounts.hasSharedReferences"
            > ({{ stepCounts.expanded ?? '?' }})</template></span>
        </button>
        <span
          :id="`case-steps-count-${caseIndex}`"
          class="visually-hidden"
        >{{ t('editor.caseStepCount', { count: stepCounts.authored }) }}<template
            v-if="stepCounts.hasSharedReferences"
          >; {{ stepCounts.expanded === undefined ? t('editor.expandedStepCountUnavailable') : t('editor.expandedStepCount', { count: stepCounts.expanded }) }}</template></span>
      </h2>
      <div
        v-show="openPanels.steps"
        :id="`case-steps-accordion-${caseIndex}`"
        class="accordion-collapse collapse show"
        :aria-labelledby="`case-steps-card-${caseIndex}`"
      >
        <div
          class="accordion-body"
        >
          <slot />
        </div>
      </div>
    </div>
    <div
      v-if="editorFeatures.accessibility"
      class="accordion-item"
    >
      <h2
        class="accordion-header"
      >
        <button
          :id="`case-accessibility-card-${caseIndex}`"
          :class="['accordion-button', { collapsed: !openPanels.accessibility }]"
          type="button"
          :aria-expanded="openPanels.accessibility"
          :aria-controls="`case-accessibility-accordion-${caseIndex}`"
          @click="selectDetailsPanel('accessibility')"
        >{{ t('editor.accessibilityTab') }}</button>
      </h2>
      <div
        v-show="openPanels.accessibility"
        :id="`case-accessibility-accordion-${caseIndex}`"
        class="accordion-collapse collapse show"
        :aria-labelledby="`case-accessibility-card-${caseIndex}`"
      >
        <div
          class="accordion-body"
        >
          <div
            v-if="selectedCase && openPanels.accessibility"
            id="case-accessibility-panel"
            :aria-labelledby="`case-accessibility-card-${caseIndex}`"
          >
        <template v-if="editing">
          <div class="form-check mb-3">
            <input :id="`case-accessibility-override-${caseIndex}`" class="form-check-input" type="checkbox" :checked="formAccessibilitySettings !== undefined" @change="changeAccessibilityOverride(($event.target as HTMLInputElement).checked)" />
            <label class="form-check-label" :for="`case-accessibility-override-${caseIndex}`">{{ t('editor.overridePlanAccessibilitySettings') }}</label>
          </div>
          <div v-if="formAccessibilitySettings" class="d-grid gap-3">
            <div class="form-check">
            <input :id="`case-accessibility-enabled-${caseIndex}`" class="form-check-input" type="checkbox" :checked="formAccessibilitySettings.enabled" @change="changeCaseAccessibilitySettings({ enabled: ($event.target as HTMLInputElement).checked })" />
              <label class="form-check-label" :for="`case-accessibility-enabled-${caseIndex}`">{{ t('editor.accessibilityEnabled') }}</label>
            </div>
            <AccessibilityTagSelector :id="`case-accessibility-tags-${caseIndex}`" :model-value="formAccessibilitySettings.tags" @update:model-value="changeCaseAccessibilitySettings({ tags: $event })" />
            <div class="form-check">
            <input :id="`case-accessibility-fail-on-violation-${caseIndex}`" class="form-check-input" type="checkbox" :checked="formAccessibilitySettings.failOnViolation" @change="changeCaseAccessibilitySettings({ failOnViolation: ($event.target as HTMLInputElement).checked })" />
              <label class="form-check-label" :for="`case-accessibility-fail-on-violation-${caseIndex}`">{{ t('editor.failOnViolation') }}</label>
            </div>
          </div>
          <p v-else class="mb-0 text-body-secondary">{{ t('editor.inheritingPlanAccessibilitySettings') }}</p>
          <button class="btn btn-primary mt-3" type="button" @click="applyCaseAccessibilitySettings">{{ t('editor.apply') }}</button>
        </template>
        <template v-else>
          <div :id="`case-view-accessibility-panel-${caseIndex}`" role="tabpanel" :aria-labelledby="`case-accessibility-card-${caseIndex}`">
            <div>
              <dl class="mb-0">
                <dt>{{ t('editor.accessibilitySettingsSource') }}</dt>
                <dd>{{ hasAccessibilityOverride ? t('editor.caseOverride') : t('editor.inherited') }}</dd>
                <dt>{{ t('editor.accessibilityEnabled') }}</dt>
                <dd>{{ (caseAccessibilitySettings ?? effectivePlanAccessibility).enabled ? t('editor.enabled') : t('editor.disabled') }}</dd>
                <dt>{{ t('editor.failOnViolation') }}</dt>
                <dd>{{ (caseAccessibilitySettings ?? effectivePlanAccessibility).failOnViolation ? t('editor.enabled') : t('editor.disabled') }}</dd>
                <dt>{{ t('editor.accessibilityRuleTags') }}</dt>
                <dd class="mb-0">{{ (caseAccessibilitySettings ?? effectivePlanAccessibility).tags?.length ? (caseAccessibilitySettings ?? effectivePlanAccessibility).tags?.join(', ') : t('editor.allRules') }}</dd>
              </dl>
            </div>
          </div>
        </template>
    </div>
        </div>
      </div>
    </div>
    <div
      v-if="editorFeatures.notifications || hasUnappliedNotifications"
      class="accordion-item"
    >
      <h2
        class="accordion-header"
      >
        <button
          :id="`case-notifications-card-${caseIndex}`"
          :class="['accordion-button', { collapsed: !openPanels.notifications }]"
          type="button"
          :aria-expanded="openPanels.notifications"
          :aria-controls="`case-notifications-accordion-${caseIndex}`"
          @click="selectDetailsPanel('notifications')"
        >{{ t('editor.notifications') }}</button>
      </h2>
      <div
        v-show="openPanels.notifications"
        :id="`case-notifications-accordion-${caseIndex}`"
        class="accordion-collapse collapse show"
        :aria-labelledby="`case-notifications-card-${caseIndex}`"
      >
        <div
          class="accordion-body"
        >
    <div
      v-if="selectedCase && openPanels.notifications"
      :id="`case-notifications-panel-${caseIndex}`"
      :aria-labelledby="`case-notifications-card-${caseIndex}`"
    >
        <template v-if="editing">
          <div class="form-check form-switch">
            <input
              v-model="notificationEnabled"
              :id="`case-notifications-enabled-${caseIndex}`"
              class="form-check-input"
              type="checkbox"
            />
            <label
              class="form-check-label"
              :for="`case-notifications-enabled-${caseIndex}`"
            >{{ t('editor.iftttEnable') }}</label>
          </div>
          <template v-if="notificationEnabled">
            <label
              class="form-label mt-3"
              :for="`case-notifications-event-${caseIndex}`"
            >{{ t('editor.iftttEvent') }}</label>
            <input
              v-model="notificationEvent"
              :id="`case-notifications-event-${caseIndex}`"
              :class="['form-control', { 'is-invalid': notificationEventBlurred && !notificationEventValid }]"
              :aria-describedby="notificationEventBlurred && !notificationEventValid ? `case-notifications-event-error-${caseIndex}` : undefined"
              @blur="notificationEventBlurred = true"
            />
            <div
              v-if="notificationEventBlurred && !notificationEventValid"
              :id="`case-notifications-event-error-${caseIndex}`"
              class="invalid-feedback d-block"
            >{{ t('editor.iftttEventInvalid') }}</div>
            <label
              class="form-label mt-3"
              :for="`case-notifications-key-env-${caseIndex}`"
            >{{ t('editor.iftttKeyEnv') }}</label>
            <input
              v-model="notificationKeyEnv"
              :id="`case-notifications-key-env-${caseIndex}`"
              :class="['form-control', { 'is-invalid': notificationKeyBlurred && !notificationKeyValid }]"
              :aria-describedby="notificationKeyBlurred && !notificationKeyValid ? `case-notifications-key-help-${caseIndex} case-notifications-key-error-${caseIndex}` : `case-notifications-key-help-${caseIndex}`"
              @blur="notificationKeyBlurred = true"
            />
            <div
              :id="`case-notifications-key-help-${caseIndex}`"
              class="form-text"
            >{{ t('editor.iftttHelp') }}</div>
            <div
              v-if="notificationKeyBlurred && !notificationKeyValid"
              :id="`case-notifications-key-error-${caseIndex}`"
              class="invalid-feedback d-block"
            >{{ t('editor.iftttKeyEnvInvalid') }}</div>
          </template>
          <button
            class="btn btn-primary mt-3"
            type="button"
            :disabled="!notificationsValid || !hasUnappliedNotifications"
            @click="applyNotifications"
          >{{ t('editor.apply') }}</button>
        </template>
        <template v-else>
          <dl v-if="selectedCase.settings?.notifications?.ifttt" class="mb-0">
            <dt>{{ t('editor.iftttEvent') }}</dt>
            <dd>{{ selectedCase.settings.notifications.ifttt.event }}</dd>
            <dt>{{ t('editor.iftttKeyEnv') }}</dt>
            <dd class="mb-0">{{ selectedCase.settings.notifications.ifttt.keyEnv }}</dd>
          </dl>
          <p v-else class="mb-0">{{ t('editor.iftttNotEnabled') }}</p>
        </template>
    </div>
        </div>
      </div>
    </div>
    <div
      v-if="editorFeatures.browser"
      class="accordion-item"
    >
      <h2
        class="accordion-header"
      >
        <button
          :id="`case-browser-card-${caseIndex}`"
          :class="['accordion-button', { collapsed: !openPanels.browser }]"
          type="button"
          :aria-expanded="openPanels.browser"
          :aria-controls="`case-browser-accordion-${caseIndex}`"
          @click="selectDetailsPanel('browser')"
        >{{ t('editor.browserTab') }}</button>
      </h2>
      <div
        v-show="openPanels.browser"
        :id="`case-browser-accordion-${caseIndex}`"
        class="accordion-collapse collapse show"
        :aria-labelledby="`case-browser-card-${caseIndex}`"
      >
        <div
          class="accordion-body"
        >
          <div
            v-if="selectedCase && openPanels.browser"
            id="case-browser-panel"
            :aria-labelledby="`case-browser-card-${caseIndex}`"
          >
        <template v-if="editing">
          <div class="form-check mb-3">
            <input :id="`case-browser-override-${caseIndex}`" class="form-check-input" type="checkbox" :checked="formBrowserSettings !== undefined" @change="changeBrowserOverride(($event.target as HTMLInputElement).checked)" />
            <label class="form-check-label" :for="`case-browser-override-${caseIndex}`">{{ t('editor.overridePlanBrowserSettings') }}</label>
          </div>
          <div v-if="formBrowserSettings" class="row g-3">
            <div class="col-sm-6">
              <label class="form-label" :for="`case-viewport-width-${caseIndex}`">{{ t('editor.viewportWidth') }}</label>
              <input :id="`case-viewport-width-${caseIndex}`" :aria-describedby="hasInvalidFormViewportWidth && shouldShowFormBrowserSettingsIssues ? `case-viewport-width-error-${caseIndex}` : undefined" :class="['form-control', { 'is-invalid': hasInvalidFormViewportWidth && shouldShowFormBrowserSettingsIssues }]" min="1" type="number" :value="formBrowserSettings.viewport?.width" @blur="validateBrowserSettings" @input="changeCaseBrowserSettings({ viewport: { width: readViewportValue($event) } })" />
              <div v-if="hasInvalidFormViewportWidth && shouldShowFormBrowserSettingsIssues" :id="`case-viewport-width-error-${caseIndex}`" class="invalid-feedback d-block">{{ t('editor.viewportMinimum') }}</div>
            </div>
            <div class="col-sm-6">
              <label class="form-label" :for="`case-viewport-height-${caseIndex}`">{{ t('editor.viewportHeight') }}</label>
              <input :id="`case-viewport-height-${caseIndex}`" :aria-describedby="hasInvalidFormViewportHeight && shouldShowFormBrowserSettingsIssues ? `case-viewport-height-error-${caseIndex}` : undefined" :class="['form-control', { 'is-invalid': hasInvalidFormViewportHeight && shouldShowFormBrowserSettingsIssues }]" min="1" type="number" :value="formBrowserSettings.viewport?.height" @blur="validateBrowserSettings" @input="changeCaseBrowserSettings({ viewport: { height: readViewportValue($event) } })" />
              <div v-if="hasInvalidFormViewportHeight && shouldShowFormBrowserSettingsIssues" :id="`case-viewport-height-error-${caseIndex}`" class="invalid-feedback d-block">{{ t('editor.viewportMinimum') }}</div>
            </div>
            <div class="col-12">
              <label class="form-label" :for="`case-time-zone-${caseIndex}`">{{ t('editor.timeZone') }}</label>
              <input :id="`case-time-zone-${caseIndex}`" :aria-describedby="caseTimeZoneIssues.length && shouldShowCaseBrowserIssues ? `case-time-zone-error-${caseIndex}` : undefined" :class="['form-control', { 'is-invalid': caseTimeZoneIssues.length && shouldShowCaseBrowserIssues }]" :value="formBrowserSettings.timeZone" @blur="validateBrowserSettings" @input="changeCaseBrowserSettings({ timeZone: ($event.target as HTMLInputElement).value })" />
              <div v-if="caseTimeZoneIssues.length && shouldShowCaseBrowserIssues" :id="`case-time-zone-error-${caseIndex}`" class="invalid-feedback d-block">{{ formatBrowserSettingIssue(caseTimeZoneIssues[0]) }}</div>
            </div>
          </div>
          <p v-else class="mb-0 text-body-secondary">{{ t('editor.inheritingPlanBrowserSettings') }}</p>
          <button class="btn btn-primary mt-3" type="button" :disabled="!isFormBrowserSettingsValid" @click="applyCaseBrowserSettings">{{ t('editor.apply') }}</button>
        </template>
        <template v-else>
          <div :id="`case-view-browser-panel-${caseIndex}`" role="tabpanel" :aria-labelledby="`case-browser-card-${caseIndex}`">
            <div>
              <dl class="mb-0">
                <dt>{{ t('editor.browserSettingsSource') }}</dt>
                <dd>{{ hasBrowserOverride ? t('editor.caseOverride') : t('editor.inherited') }}</dd>
                <dt>{{ t('editor.viewport') }}</dt>
                <dd>{{ (caseBrowserSettings ?? effectivePlanBrowser).viewport?.width }} Ã— {{ (caseBrowserSettings ?? effectivePlanBrowser).viewport?.height }}</dd>
                <dt>{{ t('editor.timeZone') }}</dt>
                <dd class="mb-0">{{ (caseBrowserSettings ?? effectivePlanBrowser).timeZone }}</dd>
              </dl>
            </div>
          </div>
        </template>
    </div>
        </div>
      </div>
    </div>
    <div
      v-if="editorFeatures.overrides"
      class="accordion-item"
    >
      <h2
        class="accordion-header"
      >
        <button
          :id="`case-overrides-card-${caseIndex}`"
          :class="['accordion-button', { collapsed: !openPanels.overrides }]"
          type="button"
          :aria-expanded="openPanels.overrides"
          :aria-controls="`case-overrides-accordion-${caseIndex}`"
          @click="selectDetailsPanel('overrides')"
        >{{ t('editor.overridesTab') }}</button>
      </h2>
      <div
        v-show="openPanels.overrides"
        :id="`case-overrides-accordion-${caseIndex}`"
        class="accordion-collapse collapse show"
        :aria-labelledby="`case-overrides-card-${caseIndex}`"
      >
        <div
          class="accordion-body"
        >
          <div
            v-if="selectedCase && openPanels.overrides"
            :id="`case-overrides-panel-${caseIndex}`"
            :aria-labelledby="`case-overrides-card-${caseIndex}`"
          >
        <template v-if="editing">
          <div class="form-check">
            <input :id="`case-timeout-override-${caseIndex}`" class="form-check-input" type="checkbox" :checked="formTimeout !== undefined" @change="changeTimeoutOverride(($event.target as HTMLInputElement).checked)" />
            <label class="form-check-label" :for="`case-timeout-override-${caseIndex}`">{{ t('editor.overridePlanStepTimeout') }}</label>
          </div>
          <template v-if="formTimeout !== undefined">
            <label class="form-label mt-3" :for="`case-timeout-${caseIndex}`">
              <AcronymText
                :text="t('editor.stepTimeout')"
              />
            </label>
            <input :id="`case-timeout-${caseIndex}`" :class="['form-control', { 'is-invalid': shouldShowCaseTimeoutIssues }]" min="1" type="number" :value="formTimeout" @blur="validateCaseTimeout" @input="changeCaseTimeout" />
            <div v-if="shouldShowCaseTimeoutIssues" class="invalid-feedback d-block">{{ caseTimeoutIssues[0]?.message }}</div>
          </template>
          <p v-else class="mt-3 mb-0 text-body-secondary">
            <AcronymText
              :text="t('editor.inheritingPlanStepTimeout', { timeout: effectivePlanTimeout })"
            />
          </p>
          <button class="btn btn-primary mt-3" type="button" :disabled="!isFormTimeoutValid" @click="applyCaseTimeout">{{ t('editor.apply') }}</button>
        </template>
        <dl v-else class="mb-0">
          <dt>
            <AcronymText
              :text="t('editor.stepTimeout')"
            />
          </dt>
          <dd>{{ caseTimeout ?? effectivePlanTimeout }}</dd>
          <dt>{{ t('editor.stepTimeoutSource') }}</dt>
          <dd class="mb-0">{{ hasTimeoutOverride ? t('editor.caseOverride') : t('editor.inherited') }}</dd>
        </dl>
    </div>
        </div>
      </div>
    </div>
    </div>
  </section>
  <ConfirmationModal
    v-if="pendingNavigation || pendingPanel"
    :cancel-label="t('editor.cancel')"
    :confirm-label="t('editor.discardLocalEdits')"
    :message="t('editor.discardUnappliedChangesConfirmation')"
    :title="t('editor.confirmationTitle')"
    @cancel="pendingNavigation = undefined; pendingPanel = undefined"
    @confirm="discardUnappliedDefaults"
  />
</template>

<style scoped>
</style>
