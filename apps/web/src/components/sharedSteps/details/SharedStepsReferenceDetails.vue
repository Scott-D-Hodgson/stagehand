<script setup lang="ts">
import { useTranslation } from 'i18next-vue';
import { computed } from 'vue';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import StepCard from '../../steps/StepCard.vue';
import type { SharedStepsReferenceDraft } from '../models/sharedStepsReferenceDraft';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: SharedStepsReferenceDraft; stepCount: number; timeout: unknown; sharedGroups?: Record<string, unknown[]> }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
const { t } = useTranslation();

/*
Reads a displayable group identifier from an incomplete reference.
---
Inputs: The shared-step reference draft.
---
Output: Its identifier, or an empty value when it is not a string.
*/
const referenceId = computed(
  () => typeof props.step.id === 'string' ? props.step.id : ''
);

/*
Reads the selected group's Steps, if the group is available.
---
Inputs: The shared group definitions and reference identifier.
---
Output: The ordered Steps or undefined for an unavailable group.
*/
const groupSteps = computed(
  () => {
    const steps = props.sharedGroups?.[referenceId.value];
    return Array.isArray(steps) ? steps : undefined;
  }
);

/*
Selects a readable Step name for an incomplete recovered draft.
---
Inputs: A Step from the shared group.
---
Output: Its authored name or an action-based fallback.
*/
function stepName(step: unknown): string {
  if (typeof step !== 'object' || step === null) return t('editor.unknownStep');
  if ('name' in step && typeof step.name === 'string' && step.name.trim()) return step.name;
  return 'action' in step && typeof step.action === 'string' ? t(`editor.${step.action}`, { defaultValue: t('editor.unknownStep') }) : t('editor.unknownStep');
}
</script>

<template>
  <StepCard
    :action-label="props.actionLabel"
    :name="typeof props.step === 'object' && props.step !== null && 'name' in props.step && typeof props.step.name === 'string' ? props.step.name : undefined"
    :description="typeof props.step.description === 'string' ? props.step.description : undefined"
    :editing="props.editing"
    :index="props.index"
    :invalid="props.invalid"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @edit="emit('edit')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
    @update:timeout="emit('update:timeout', $event)"
  >
    <HiddenFeatureWarning
      v-if="!editorFeatures.sharedSteps"
      feature="sharedSteps"
    />
    <p
      v-if="groupSteps !== undefined && groupSteps.length === 0"
      class="mb-0 text-body-secondary"
    >{{ t('editor.sharedStepsCount', { count: 0 }) }}</p>
    <ul
      v-else-if="groupSteps !== undefined"
      class="mb-0 text-break"
    >
      <li
        v-for="(step, index) in groupSteps"
        :key="index"
      >{{ stepName(step) }}</li>
    </ul>
    <p
      v-if="!Object.hasOwn(props.sharedGroups ?? {}, referenceId)"
      class="text-danger mt-2 mb-0"
    >{{ t('editor.sharedReferenceMissing', { id: referenceId }) }}</p>
  </StepCard>
</template>
