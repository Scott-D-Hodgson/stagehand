<script setup lang="ts">
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import StepCard from '../../steps/StepCard.vue';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: unknown; stepCount: number; timeout: unknown; sharedGroups?: Record<string, unknown[]> }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
const { t } = useTranslation();
</script>

<template>
  <StepCard
    :action-label="props.actionLabel"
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
      {{ (props.step as { id?: string }).id }}
      <HiddenFeatureWarning
        v-if="!editorFeatures.sharedSteps"
        feature="sharedSteps"
      />
    </p>
    <p
      v-if="!Object.hasOwn(props.sharedGroups ?? {}, (props.step as { id?: string }).id ?? '')"
      class="text-danger mt-2 mb-0"
    >{{ t('editor.sharedReferenceMissing', { id: (props.step as { id?: string }).id }) }}</p>
  </StepCard>
</template>
