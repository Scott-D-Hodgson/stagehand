<script setup lang="ts">
import LabelLocatorWaitDetails from '../details/LabelLocatorWaitDetails.vue';
import type { LabelLocatorWaitDraft } from '../models/labelLocatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: LabelLocatorWaitDraft; validationRequested: boolean }>();
const emit = defineEmits<{ update: [item: LabelLocatorWaitDraft] }>();
</script>

<template>
  <LabelLocatorWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
