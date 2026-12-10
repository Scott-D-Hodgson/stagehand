<script setup lang="ts">
import WaitDetails from '../details/WaitDetails.vue';
import DelayWaitDetails from '../details/DelayWaitDetails.vue';
import type { DelayWaitDraft } from '../models/delayWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; index: number; item: DelayWaitDraft; validationRequested: boolean; waitCount: number }>();
const emit = defineEmits<{ update: [item: DelayWaitDraft] }>();

/*
Forwards a replacement Delay wait after the shared details control updates it.
---
Inputs: A wait value from the details control.
---
Output: A type-specific replacement draft.
*/
function update(item: unknown): void {
  if (typeof item === 'object' && item !== null && 'delay' in item) {
    emit('update', item as DelayWaitDraft);
  }
}
</script>

<template>
  <WaitDetails
    :actions="false"
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :index="props.index"
    :item="props.item"
    :validation-requested="props.validationRequested"
    :wait-count="props.waitCount"
    @update="update"
  >
    <DelayWaitDetails
      :editing="props.editing"
      :id-prefix="props.idPrefix"
      :item="props.item"
      :validation-requested="props.validationRequested"
      @update="emit('update', $event)"
    />
  </WaitDetails>
</template>
