<script setup lang="ts">
import StepCard from '../../StepCard.vue';
import type { ClickStepDraft } from '../models/clickStepDraft';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: ClickStepDraft; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
</script>

<template>
  <StepCard
    :action-label="props.actionLabel"
    :name="typeof props.step === 'object' && props.step !== null && 'name' in props.step && typeof props.step.name === 'string' ? props.step.name : undefined"
    :description="typeof props.step.description === 'string' ? props.step.description : undefined"
    :editing="props.editing"
    :index="props.index"
    :invalid="props.invalid"
    :step="props.step"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @edit="emit('edit')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
    @update:timeout="emit('update:timeout', $event)"
  />
</template>
