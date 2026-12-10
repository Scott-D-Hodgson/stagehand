<script setup lang="ts">
import WaitDetails from '../details/WaitDetails.vue';
import LocatorWaitDetails from '../details/LocatorWaitDetails.vue';
import type { LocatorWaitDraft } from '../models/locatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; index: number; item: LocatorWaitDraft; validationRequested: boolean; waitCount: number }>();
const emit = defineEmits<{ update: [item: LocatorWaitDraft] }>();

/*
Forwards a replacement Locator wait after the shared details control updates it.
---
Inputs: A wait value from the details control.
---
Output: A type-specific replacement draft.
*/
function update(item: unknown): void {
  if (typeof item === 'object' && item !== null && 'waitFor' in item) {
    emit('update', item as LocatorWaitDraft);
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
    <LocatorWaitDetails
      :editing="props.editing"
      :id-prefix="props.idPrefix"
      :item="props.item"
      :validation-requested="props.validationRequested"
      @update="emit('update', $event)"
    />
  </WaitDetails>
</template>
