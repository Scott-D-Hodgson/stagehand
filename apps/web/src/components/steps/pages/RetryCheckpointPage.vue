<script setup lang="ts">
import { useTranslation } from 'i18next-vue';
import StepDescription from '../StepDescription.vue';
import type { RetryCheckpointStepDraft } from '../models/retryCheckpointStepDraft';

const props = defineProps<{ editing: boolean; hasUnappliedChanges: boolean; step: RetryCheckpointStepDraft }>();
const emit = defineEmits<{ apply: [] }>();
const { t } = useTranslation();
</script>

<template>
  <section>
    <h2
      class="h3"
    >{{ t('editor.defaultTab') }}</h2>
    <template
      v-if="props.editing"
    >
      <StepDescription
        :editing="true"
      />
      <button
        class="btn btn-primary mt-3 d-block"
        type="button"
        :disabled="!props.hasUnappliedChanges"
        @click="emit('apply')"
      >{{ t('editor.apply') }}</button>
    </template>
    <dl
      v-else
      class="mb-0"
    >
      <StepDescription
        :editing="false"
      />
    </dl>
  </section>
</template>
