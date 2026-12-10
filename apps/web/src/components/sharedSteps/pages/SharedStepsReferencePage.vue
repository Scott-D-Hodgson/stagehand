<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import StepReferences from '../../steps/StepReferences.vue';
import StepDescription from '../../steps/StepDescription.vue';
import type { SharedStepsReferenceDraft } from '../models/sharedStepsReferenceDraft';

const props = defineProps<{ step: SharedStepsReferenceDraft; editing: boolean; hasUnappliedChanges: boolean; description: string; sharedGroups?: Record<string, unknown[]>; previewDrafts?: Record<string, CaseDraft>; caseIndex: number; planLocale: string; planVariables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ apply: []; 'update:step': [step: SharedStepsReferenceDraft] }>();
const { t } = useTranslation();

/*
Reads a displayable group identifier from a potentially incomplete reference.
---
Inputs: The shared-step reference draft.
---
Output: Its identifier, or an empty value when it is not a string.
*/
const referenceId = computed(
  () => typeof props.step.id === 'string' ? props.step.id : ''
);
</script>

<template>
  <section
    aria-labelledby="shared-reference-page-heading"
  >
    <h2
      id="shared-reference-page-heading"
      class="h3"
    >{{ t('editor.sharedStepsGroup') }}</h2>
    <template
      v-if="props.editing && editorFeatures.sharedSteps"
    >
      <label
        class="form-label"
        for="shared-reference-page-id"
      >{{ t('editor.sharedStepsGroup') }}</label>
      <select
        id="shared-reference-page-id"
        class="form-select"
        :value="referenceId"
        @change="emit('update:step', { ...props.step, id: ($event.target as HTMLSelectElement).value })"
      >
        <option
          v-if="!Object.hasOwn(props.sharedGroups ?? {}, referenceId)"
          :value="referenceId"
        >{{ referenceId }}</option>
        <option
          v-for="id in Object.keys(props.sharedGroups ?? {}).sort((left, right) => left.localeCompare(right))"
          :key="id"
          :value="id"
        >{{ id }}</option>
      </select>
      <StepDescription
        :editing="true"
      />
      <button
        class="btn btn-primary mt-3 d-block"
        type="button"
        :disabled="!props.hasUnappliedChanges || !Object.hasOwn(props.sharedGroups ?? {}, referenceId)"
        @click="emit('apply')"
      >{{ t('editor.apply') }}</button>
    </template>
    <p v-else>
      {{ referenceId }}
      <HiddenFeatureWarning
        v-if="!editorFeatures.sharedSteps"
        feature="sharedSteps"
      />
    </p>
    <dl
      v-if="!props.editing && props.description"
      class="mb-0"
    >
      <StepDescription
        :editing="false"
      />
    </dl>
    <p
      v-if="!Object.hasOwn(props.sharedGroups ?? {}, referenceId)"
      class="text-danger mt-2"
    >{{ t('editor.sharedReferenceMissing', { id: referenceId }) }}</p>
    <StepReferences
      v-if="props.previewDrafts !== undefined"
      :case-drafts="props.previewDrafts"
      :case-index="props.caseIndex"
      :editing="false"
      :plan-locale="props.planLocale"
      :plan-variables="props.planVariables"
      :preview="true"
      selected-path="preview"
    />
  </section>
</template>
