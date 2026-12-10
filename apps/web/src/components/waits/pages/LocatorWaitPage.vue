<script setup lang="ts">
import LocatorWaitDetails from '../details/LocatorWaitDetails.vue';
import type { LocatorWaitDraft } from '../models/locatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; index: number; item: LocatorWaitDraft; validationRequested: boolean; waitCount: number }>();
const emit = defineEmits<{ update: [item: LocatorWaitDraft] }>();

</script>

<template>
  <LocatorWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
