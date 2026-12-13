<script setup lang="ts">
import XPathLocatorWaitDetails from '../details/XPathLocatorWaitDetails.vue';
import type { XPathLocatorWaitDraft } from '../models/xpathLocatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: XPathLocatorWaitDraft; validationRequested: boolean }>();
const emit = defineEmits<{ update: [item: XPathLocatorWaitDraft] }>();
</script>

<template>
  <XPathLocatorWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
