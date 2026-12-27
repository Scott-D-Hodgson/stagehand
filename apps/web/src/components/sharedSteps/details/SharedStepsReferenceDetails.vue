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
    <p class="mb-0 text-break">
      {{ referenceId }}
      <HiddenFeatureWarning
        v-if="!editorFeatures.sharedSteps"
        feature="sharedSteps"
      />
    </p>
    <p
      v-if="Array.isArray(props.sharedGroups?.[referenceId])"
      class="mt-1 mb-0 text-body-secondary"
    >{{ t('editor.sharedStepsCount', { count: props.sharedGroups?.[referenceId]?.length ?? 0 }) }}</p>
    <p
      v-if="!Object.hasOwn(props.sharedGroups ?? {}, referenceId)"
      class="text-danger mt-2 mb-0"
    >{{ t('editor.sharedReferenceMissing', { id: referenceId }) }}</p>
  </StepCard>
</template>
