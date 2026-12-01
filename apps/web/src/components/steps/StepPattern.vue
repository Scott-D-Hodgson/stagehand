<script setup lang="ts">
import { computed } from 'vue';
import { stepActionIcons, type StepAction } from './step-icons';

const props = defineProps<{ steps: unknown[] }>();

/*
Builds a repeating pattern from the supported step actions.
---
Inputs: The steps belonging to a Case or shared group.
---
Output: Twelve icons cycling through supported actions, or empty-set icons for an empty list.
*/
const icons = computed(
  () => {
    if (props.steps.length === 0) {
      return Array.from({ length: 12 }, () => 'fa-solid fa-empty-set');
    }
    const actions = props.steps.flatMap((step) => {
      if (typeof step !== 'object' || step === null || !('action' in step) || typeof step.action !== 'string' || !Object.hasOwn(stepActionIcons, step.action)) {
        return [];
      }
      return [stepActionIcons[step.action as StepAction]];
    });
    return actions.length === 0 ? [] : Array.from({ length: 12 }, (_, index) => actions[index % actions.length]!);
  }
);
</script>

<template>
  <div
    v-if="icons.length > 0"
    class="step-pattern position-absolute top-0 start-0 w-100 h-100"
    aria-hidden="true"
  >
    <i
      v-for="(icon, index) in icons"
      :key="index"
      :class="icon"
    ></i>
  </div>
</template>

<style scoped>
.step-pattern {
  align-content: center;
  color: var(--bs-secondary-color);
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(6, minmax(0, 0.2fr));
  opacity: 0.05;
  pointer-events: none;
  transform: rotate(-12deg) scale(1.5);
}

.step-pattern :deep(svg) {
  font-size: 2.75rem;
  justify-self: center;
}
</style>
