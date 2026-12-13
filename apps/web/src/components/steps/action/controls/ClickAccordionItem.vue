<script setup lang="ts">
import { inject, ref } from 'vue';

const props = defineProps<{ id: string; title: string; initiallyOpen?: boolean }>();
const requestChange = inject<(change: () => void) => void>('stagehandRequestStepPanelChange', (change) => change());
const open = ref(props.initiallyOpen === true);

/*
Changes the accordion section after checking for unapplied edits.
---
Inputs: The current section state and the owning Step's navigation guard.
---
Output: An opened or closed section when the change is allowed.
*/
function toggle(): void {
  requestChange(() => { open.value = !open.value; });
}
</script>

<template>
  <div
    class="accordion-item"
  >
    <h2
      class="accordion-header"
    >
      <button
        :class="['accordion-button', { collapsed: !open }]"
        type="button"
        :aria-controls="props.id"
        :aria-expanded="open"
        @click="toggle"
      >{{ props.title }}</button>
    </h2>
    <div
      v-show="open"
      :id="props.id"
      class="accordion-collapse"
    >
      <div
        class="accordion-body"
      ><slot></slot></div>
    </div>
  </div>
</template>
