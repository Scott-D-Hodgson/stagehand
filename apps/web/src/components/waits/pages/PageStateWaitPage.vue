<script setup lang="ts">
import PageStateWaitDetails from '../details/PageStateWaitDetails.vue';
import type { PageStateWaitDraft } from '../models/pageStateWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; index: number; item: PageStateWaitDraft; validationRequested: boolean; waitCount: number }>();
const emit = defineEmits<{ update: [item: PageStateWaitDraft] }>();

</script>

<template>
  <PageStateWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
