<script setup lang="ts">
import DelayWaitDetails from '../details/DelayWaitDetails.vue';
import type { DelayWaitDraft } from '../models/delayWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; index: number; item: DelayWaitDraft; validationRequested: boolean; waitCount: number }>();
const emit = defineEmits<{ update: [item: DelayWaitDraft] }>();

</script>

<template>
  <DelayWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
