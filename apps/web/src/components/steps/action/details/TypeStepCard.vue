<script setup lang="ts">
import type { TypeStepDraft } from '../models/typeStepDraft';
import TypeStepDetails from './TypeStepDetails.vue';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; step: TypeStepDraft; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
</script>

<template>
  <TypeStepDetails
    :action-label="props.actionLabel"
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
