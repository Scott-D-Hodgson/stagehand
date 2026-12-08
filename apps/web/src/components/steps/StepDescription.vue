<script setup lang="ts">
import { inject, type WritableComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';

defineProps<{ editing: boolean }>();
const state = { description: inject<WritableComputedRef<string>>('stagehandStepDescription') };
const { t } = useTranslation();
</script>

<template>
  <template
    v-if="editing && state.description"
  >
    <label
      class="form-label mt-3"
      for="step-description"
    >{{ t('editor.descriptionOptional') }}</label>
    <textarea
      id="step-description"
      class="form-control"
      :value="state.description.value"
      rows="3"
      @input="state.description.value = ($event.target as HTMLTextAreaElement).value"
    ></textarea>
  </template>
  <template
    v-else-if="state.description?.value"
  >
    <dt>{{ t('editor.description') }}</dt>
    <dd
      style="white-space: pre-wrap"
    >{{ state.description.value }}</dd>
  </template>
</template>
