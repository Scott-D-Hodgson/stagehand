<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import TypeStepDetails from './TypeStepDetails.vue';
import VariableTemplatePreview from '../../../variables/controls/VariableTemplatePreview.vue';
import type { FillStepDraft } from '../models/fillStepDraft';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: FillStepDraft; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
const { t } = useTranslation();

/*
Adapts the Fill value for the shared text-value preview.
---
Inputs: The Fill step and its Value field.
---
Output: An equivalent preview retaining the step's variable scope.
*/
const previewStep = computed(
  () => ({ ...props.step, text: props.step.value })
);
</script>

<template>
  <TypeStepDetails
    :action-label="props.actionLabel"
    :editing="props.editing"
    :index="props.index"
    :invalid="props.invalid"
    :step="previewStep"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @edit="emit('edit')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
    @update:timeout="emit('update:timeout', $event)"
  >
    <p
      v-if="typeof props.step.locator === 'object' && props.step.locator !== null && 'innerText' in props.step.locator && typeof props.step.locator.innerText === 'string'"
      class="mb-0 text-body-secondary text-break"
    >{{ t('editor.innerText') }}: <VariableTemplatePreview
      :text="props.step.locator.innerText"
      :step="props.step"
    /></p>
  </TypeStepDetails>
</template>
