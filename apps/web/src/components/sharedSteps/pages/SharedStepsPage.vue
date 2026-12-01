<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import StepReferences from '../../steps/StepReferences.vue';

const props = defineProps<{ editing: boolean; id: string; locale: string; steps: unknown[]; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:steps': [steps: unknown[]] }>();
const { t } = useTranslation();

/*
Provides the shared step list in the shape used by the existing step editor.
---
Inputs: The selected group's identifier and steps.
---
Output: A temporary editing context that is never stored as a case.
*/
const caseDrafts = computed<Record<string, CaseDraft>>(
  () => ({ shared: { version: 1, id: props.id, steps: props.steps } })
);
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
    <StepReferences
      :case-drafts="caseDrafts"
      :case-index="0"
      :editing="props.editing"
      :plan-locale="props.locale"
      :plan-variables="props.variables"
      selected-path="shared"
      :shared-steps-id="props.id"
      @remove:step="(_path, index) => emit('update:steps', props.steps.filter((_, candidate) => candidate !== index))"
      @update:steps="(_path, steps) => emit('update:steps', steps)"
    />
    <div class="mt-4">
      <RouterLink
        class="btn btn-outline-secondary"
        :to="{ name: 'plan' }"
      ><i
        class="fa-solid fa-arrow-turn-down-left"
        aria-hidden="true"
      ></i> {{ t('editor.return') }}</RouterLink>
    </div>
  </section>
</template>
