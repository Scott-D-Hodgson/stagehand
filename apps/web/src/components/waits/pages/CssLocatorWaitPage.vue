<script setup lang="ts">
import CssLocatorWaitDetails from '../details/CssLocatorWaitDetails.vue';
import type { CssLocatorWaitDraft } from '../models/cssLocatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: CssLocatorWaitDraft; validationRequested: boolean }>();
const emit = defineEmits<{ update: [item: CssLocatorWaitDraft] }>();
</script>

<template>
  <CssLocatorWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
