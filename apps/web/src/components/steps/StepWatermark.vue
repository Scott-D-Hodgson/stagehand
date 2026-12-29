<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

defineProps<{ icon?: string; icons?: string[] }>();
const pattern = ref<HTMLElement>();
const columns = ref(1);
const rows = ref(1);
let observer: ResizeObserver | undefined;

/*
Sizes the staggered pattern to cover its card.
---
Inputs: The watermark container's current dimensions.
---
Output: Updated row and column counts for the decorative icons.
*/
function updatePattern(): void {
  const bounds = pattern.value?.getBoundingClientRect();
  if (bounds === undefined) return;
  columns.value = Math.max(1, Math.ceil((bounds.width + 72) / 144));
  rows.value = Math.max(1, Math.ceil(bounds.height / 144));
}

onMounted(() => {
  updatePattern();
  if (pattern.value !== undefined && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(updatePattern);
    observer.observe(pattern.value);
  }
});

onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div
    ref="pattern"
    class="step-card-pattern"
    aria-hidden="true"
  >
    <div
      v-for="row in rows"
      :key="row"
      :class="['step-card-pattern-row', { staggered: row % 2 === 0 }]"
    >
      <span
        v-for="column in columns"
        class="step-card-pattern-icon"
        :key="column"
      ><i
        :class="icons?.length ? icons[((row - 1) * columns + column - 1) % icons.length] : icon"
      ></i></span>
    </div>
  </div>
</template>

<style scoped>
.step-card-pattern {
  color: var(--bs-secondary-color);
  inset: 0;
  opacity: 0.05;
  pointer-events: none;
  position: absolute;
}
.step-card-pattern-row {
  align-items: center;
  display: flex;
  gap: 56px;
  height: 144px;
}
.step-card-pattern-row.staggered {
  transform: translateX(-72px);
}
.step-card-pattern-icon {
  display: inline-flex;
  flex: 0 0 88px;
  font-size: 5.5rem;
  transform: rotate(-25deg);
  width: 88px;
}
.step-card-pattern-icon :deep(svg) {
  width: 100%;
}
</style>
