<script setup lang="ts">
import RoleLocatorWaitDetails from '../details/RoleLocatorWaitDetails.vue';
import type { RoleLocatorWaitDraft } from '../models/roleLocatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: RoleLocatorWaitDraft; validationRequested: boolean }>();
const emit = defineEmits<{ update: [item: RoleLocatorWaitDraft] }>();
</script>

<template>
  <RoleLocatorWaitDetails
    :editing="props.editing"
    :id-prefix="props.idPrefix"
    :item="props.item"
    :validation-requested="props.validationRequested"
    @update="emit('update', $event)"
  />
</template>
