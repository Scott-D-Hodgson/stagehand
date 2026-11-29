<script setup lang="ts">
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';

const props = defineProps<{ id: string; steps: unknown[] }>();
const { t } = useTranslation();
</script>

<template>
  <section aria-labelledby="shared-steps-page-heading">
    <h1
      id="shared-steps-page-heading"
      class="h2"
    >{{ props.id }}<HiddenFeatureWarning
      v-if="!editorFeatures.sharedSteps"
      feature="sharedSteps"
    /></h1>
    <p>{{ t('editor.sharedStepsCount', { count: props.steps.length }) }}</p>
    <ol v-if="props.steps.length > 0">
      <li
        v-for="(step, index) in props.steps"
        :key="index"
      >{{ typeof step === 'object' && step !== null && 'action' in step ? step.action : t('editor.unknownStep') }}</li>
    </ol>
    <RouterLink
      class="btn btn-outline-secondary"
      :to="{ name: 'plan' }"
    ><i
      class="fa-solid fa-arrow-turn-down-left"
      aria-hidden="true"
    ></i> {{ t('editor.return') }}</RouterLink>
  </section>
</template>
