<script setup lang="ts">
import ClockTimeWaitDetails from '../details/ClockTimeWaitDetails.vue';
import type { ClockTimeWaitDraft } from '../models/clockTimeWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: ClockTimeWaitDraft; validationRequested: boolean }>();
const emit = defineEmits<{ update: [item: ClockTimeWaitDraft] }>();
</script>

<template>
  <ClockTimeWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
