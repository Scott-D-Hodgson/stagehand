<script setup lang="ts">
import StepCard from '../StepCard.vue';
import type { RetryCheckpointStepDraft } from '../models/retryCheckpointStepDraft';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: RetryCheckpointStepDraft; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; move: [direction: -1 | 1]; remove: [] }>();
</script>

<template>
  <StepCard
    :action-label="props.actionLabel"
    :name="typeof props.step === 'object' && props.step !== null && 'name' in props.step && typeof props.step.name === 'string' ? props.step.name : undefined"
    :description="typeof props.step.description === 'string' ? props.step.description : undefined"
    :editable="false"
    :editing="props.editing"
    :index="props.index"
    :invalid="props.invalid"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
  />
</template>
