<script setup lang="ts">
import WaitDetails from '../details/WaitDetails.vue';
import PageStateWait from '../details/PageStateWait.vue';
import type { PageStateWaitDraft } from '../models/pageStateWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; index: number; item: PageStateWaitDraft; validationRequested: boolean; waitCount: number }>();
const emit = defineEmits<{ update: [item: PageStateWaitDraft] }>();

/*
Forwards a replacement PageState wait after the shared details control updates it.
---
Inputs: A wait value from the details control.
---
Output: A type-specific replacement draft.
*/
function update(item: unknown): void {
  if (typeof item === 'object' && item !== null && 'waitForState' in item) {
    emit('update', item as PageStateWaitDraft);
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
    <PageStateWait
      :editing="props.editing"
      :id-prefix="props.idPrefix"
      :item="props.item"
      @update="emit('update', $event)"
    />
  </WaitDetails>
</template>
