<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import LocatorDetails from '../../controls/LocatorDetails.vue';
import StepAccordionItem from '../controls/StepAccordionItem.vue';
import InteractionOverrides from '../controls/InteractionOverrides.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import type { TypeStepDraft } from '../models/typeStepDraft';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import TypeTextForm from '../controls/TypeTextForm.vue';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: TypeStepDraft; planLocale: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; 'update:step': [step: TypeStepDraft]; 'save:locator': [locator: Record<string, string>]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
const valueValid = ref(false);

/*
Applies the validated overrides to the owning Type Step.
---
Inputs: Locally edited timeout and scrolling settings.
---
Output: An explicit Step update followed by an Apply request.
*/
function applyOverrides(settings: { timeout: number | string; scrollIntoView: boolean }): void {
  emit('update:timeout', settings.timeout);
  emit('update:scroll-into-view', settings.scrollIntoView);
  emit('save');
}

</script>

<template>
  <section
    aria-label="Type step details"
  >
    <WaitReferences
      chronological
      :after="Array.isArray(props.step.after) ? props.step.after : []"
      :before="Array.isArray(props.step.before) ? props.step.before : []"
      :editing="props.editing"
      @update:after="emit('update:after', $event)"
      @update:before="emit('update:before', $event)"
    >
      <template
        #between
      >
        <StepAccordionItem
          id="type-locator"
          :title="t('editor.locator')"
        >
          <LocatorDetails
            :editing="props.editing"
            :locator="props.step.locator"
            @save="emit('save:locator', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          id="type-value"
          :title="t('editor.text')"
        >
          <template
            v-if="props.editing"
          >
            <TypeTextForm
              :editing="true"
              :index="props.index"
              :plan-locale="props.planLocale"
              :value="typeof props.step.text === 'string' ? props.step.text : (typeof props.step.text === 'object' && props.step.text !== null && 'var' in props.step.text && typeof props.step.text.var === 'string' ? { var: props.step.text.var } : '')"
              :variables="props.variables"
              @update:value="emit('update:step', { ...props.step, text: $event })"
              @valid="valueValid = $event"
            />
            <button
              class="btn btn-primary mt-3"
              type="button"
              :disabled="!valueValid"
              @click="emit('save')"
            >{{ t('editor.apply') }}</button>
          </template>
          <template
            v-else
          >
            <TypeTextForm
              :editing="false"
              :index="props.index"
              :plan-locale="props.planLocale"
              :value="typeof props.step.text === 'string' ? props.step.text : (typeof props.step.text === 'object' && props.step.text !== null && 'var' in props.step.text && typeof props.step.text.var === 'string' ? { var: props.step.text.var } : '')"
              :variables="props.variables"
            />
          </template>
        </StepAccordionItem>
      </template>
      <template
        #end
      >
        <StepAccordionItem
          v-if="editorFeatures.overrides"
          id="type-overrides"
          :title="t('editor.overridesTab')"
        >
          <InteractionOverrides
            :editing="props.editing"
            :index="props.index"
            :inherited-timeout="props.inheritedTimeout"
            kind="type"
            :scroll-into-view="props.step.scrollIntoView !== false"
            :timeout="props.step.timeout"
            @apply="applyOverrides"
          />
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
