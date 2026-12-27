<script setup lang="ts">
import VariableTemplatePreview from '../../../variables/controls/VariableTemplatePreview.vue';
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import StepCard from '../../StepCard.vue';
import type { ClickStepDraft } from '../models/clickStepDraft';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: ClickStepDraft; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
const { t } = useTranslation();

/*
Determines the locator summary for the click step.
---
Inputs: The step locator.
---
Output: The role and optional accessible name.
*/
const target = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null) return '';
    if ('css' in locator && typeof locator.css === 'string') return `${t('editor.cssSelector')}: ${locator.css}`;
    if ('xpath' in locator && typeof locator.xpath === 'string') return `${t('editor.xpathSelector')}: ${locator.xpath}`;
    if ('label' in locator && typeof locator.label === 'string') return `${t('editor.label')}: ${locator.label}`;
    if (!('role' in locator)) return '';
    const role = typeof locator.role === 'string' ? locator.role : '';
    const name = 'name' in locator && typeof locator.name === 'string' ? locator.name : '';
    return `${role}${name ? `: ${name}` : ''}`;
  }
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
    <p
      class="mb-0 text-body-secondary text-break"
    >
      <VariableTemplatePreview
        :text="target"
        :step="props.step"
        acronyms
      />
    </p>
    <p
      v-if="typeof props.step.locator === 'object' && props.step.locator !== null && 'innerText' in props.step.locator && typeof props.step.locator.innerText === 'string'"
      class="mb-0 text-body-secondary text-break"
    >{{ t('editor.innerText') }}: <VariableTemplatePreview
      :text="props.step.locator.innerText"
      :step="props.step"
    /></p>
  </StepCard>
</template>
