<script setup lang="ts">
import { useTranslation } from 'i18next-vue';
import type { AccessibilitySettingsDraft, CaseBrowserSettingsDraft, CaseDefaultsUpdate, CaseDraft, PlanBrowserSettingsDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import StepReferences from '../../steps/StepReferences.vue';
import CaseDetails from '../details/CaseDetails.vue';
import type { ExtractSharedStepsRequest } from '../../../services/sharedStepsService';

const props = defineProps<{
  caseCount: number;
  caseDrafts: Record<string, CaseDraft>;
  caseIndex: number;
  casePath: string;
  casePaths: string[];
  editing: boolean;
  planAccessibility: AccessibilitySettingsDraft | undefined;
  planBrowser: PlanBrowserSettingsDraft | undefined;
  planLocale: string;
  planVariables: Record<string, VariableDefinitionDraft>;
  sharedGroups: Record<string, unknown[]>;
  planTimeout: unknown;
}>();
const emit = defineEmits<{
  move: [index: number, direction: -1 | 1];
  remove: [index: number];
  'remove:step': [path: string, index: number];
  select: [path: string];
  'update:accessibility': [path: string, accessibility: AccessibilitySettingsDraft | undefined];
  'update:browser': [path: string, browser: CaseBrowserSettingsDraft | undefined];
  'update:case-id': [path: string, id: string];
  'update:notifications': [path: string, notifications: { ifttt: { event: string; keyEnv: string } } | undefined];
  'update:defaults': [path: string, values: CaseDefaultsUpdate];
  'update:steps': [path: string, steps: unknown[]];
  'update:timeout': [path: string, timeout: unknown | undefined];
  'extract:steps': [request: ExtractSharedStepsRequest];
}>();
const { t } = useTranslation();
</script>

<template>
  <CaseDetails
    :case-count="props.caseCount"
    :case-drafts="props.caseDrafts"
    :case-index="props.caseIndex"
    :case-path="props.casePath"
    :case-paths="props.casePaths"
    :editing="props.editing"
    :expanded="true"
    :framed="false"
    :plan-accessibility="props.planAccessibility"
    :plan-browser="props.planBrowser"
    :plan-locale="props.planLocale"
    :plan-timeout="props.planTimeout"
    :shared-groups="props.sharedGroups"
    @move-reference="({ index, direction }) => emit('move', index, direction)"
    @remove-reference="emit('remove', $event)"
    @select-reference="emit('select', $event)"
    @update:accessibility="(path, accessibility) => emit('update:accessibility', path, accessibility)"
    @update:browser="(path, browser) => emit('update:browser', path, browser)"
    @update:case-id="(path, id) => emit('update:case-id', path, id)"
    @update:notifications="(path, notifications) => emit('update:notifications', path, notifications)"
    @update:defaults="(path, values) => emit('update:defaults', path, values)"
    @update:timeout="(path, timeout) => emit('update:timeout', path, timeout)"
  >
    <StepReferences
      :case-drafts="props.caseDrafts"
      :case-index="props.caseIndex"
      :editing="props.editing"
      :plan-locale="props.planLocale"
      :plan-variables="props.planVariables"
      :shared-groups="props.sharedGroups"
      :selected-path="props.casePath"
      :hide-heading="true"
      @extract:steps="emit('extract:steps', $event)"
      @remove:step="(path, index) => emit('remove:step', path, index)"
      @update:steps="(path, steps) => emit('update:steps', path, steps)"
    />
  </CaseDetails>
  <div
    class="mt-4"
  >
    <RouterLink
      :to="{ name: 'plan' }"
      class="btn btn-outline-secondary"
    ><i class="fa-solid fa-arrow-turn-down-left" aria-hidden="true"></i> {{ t('editor.return') }}</RouterLink>
  </div>
</template>
