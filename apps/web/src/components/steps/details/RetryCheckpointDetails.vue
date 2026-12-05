<script setup lang="ts">
import StepCard from '../StepCard.vue';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; move: [direction: -1 | 1]; remove: [] }>();
</script>

<template>
  <StepCard
    :action-label="props.actionLabel"
    :editable="false"
    :editing="props.editing"
    :index="props.index"
    :invalid="props.invalid"
    :navigable="false"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
  />
</template>
