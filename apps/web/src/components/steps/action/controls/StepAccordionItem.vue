<script setup lang="ts">
import { computed, inject, reactive, ref, type Ref } from 'vue';
import AcronymText from '../../../controls/AcronymText.vue';

const props = defineProps<{ count?: number; countDescription?: string; id: string; title: string }>();
const requestChange = inject<(change: () => void) => void>('stagehandRequestStepPanelChange', (change) => change());
const panels = inject<Record<string, Record<string, boolean>>>('stagehandStepPanels', reactive({}));
const panelKey = inject<Readonly<Ref<string>>>('stagehandStepPanelKey', ref('default'));

/*
Finds whether this section is open for the current Step.
---
Inputs: The Step key and accordion section identifier.
---
Output: The remembered state, closed by default.
*/
const open = computed(
  () => panels[panelKey.value]?.[props.id] === true
);

/*
Changes the accordion section after checking for unapplied edits.
---
Inputs: The current section state and the owning Step's navigation guard.
---
Output: An opened or closed section when the change is allowed.
*/
function toggle(): void {
  requestChange(() => {
    const next = !open.value;
    panels[panelKey.value] ??= {};
    panels[panelKey.value]![props.id] = next;
  });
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
        :aria-describedby="props.count === undefined ? undefined : `${props.id}-count`"
        :aria-expanded="open"
        @click="toggle"
      ><AcronymText
          :text="props.title"
        /><span
          v-if="props.count !== undefined"
          class="badge text-bg-secondary ms-2"
          aria-hidden="true"
        >{{ props.count }}</span></button>
    </h2>
    <span
      v-if="props.count !== undefined"
      :id="`${props.id}-count`"
      class="visually-hidden"
    >{{ props.countDescription }}</span>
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
