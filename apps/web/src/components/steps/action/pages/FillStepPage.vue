<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import LocatorDetails from '../../controls/LocatorDetails.vue';
import StepAccordionItem from '../controls/StepAccordionItem.vue';
import InteractionOverrides from '../controls/InteractionOverrides.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import type { FillStepDraft } from '../models/fillStepDraft';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import FillValueForm from '../controls/FillValueForm.vue';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: FillStepDraft; planLocale: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; 'update:step': [step: FillStepDraft]; 'save:locator': [locator: Record<string, string>]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
const valueValid = ref(false);

/*
Applies the validated overrides to the owning Fill Step.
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
    aria-label="Fill step details"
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
          id="fill-locator"
          :title="t('editor.locator')"
        >
          <LocatorDetails
            :editing="props.editing"
            :locator="props.step.locator"
            @save="emit('save:locator', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          id="fill-value"
          :title="t('editor.value')"
        >
          <template
            v-if="props.editing"
          >
            <FillValueForm
              :editing="true"
              :index="props.index"
              :plan-locale="props.planLocale"
              :value="typeof props.step.value === 'string' ? props.step.value : (typeof props.step.value === 'object' && props.step.value !== null && 'var' in props.step.value && typeof props.step.value.var === 'string' ? { var: props.step.value.var } : '')"
              :variables="props.variables"
              @update:value="emit('update:step', { ...props.step, value: $event })"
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
            <FillValueForm
              :editing="false"
              :index="props.index"
              :plan-locale="props.planLocale"
              :value="typeof props.step.value === 'string' ? props.step.value : (typeof props.step.value === 'object' && props.step.value !== null && 'var' in props.step.value && typeof props.step.value.var === 'string' ? { var: props.step.value.var } : '')"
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
          id="fill-overrides"
          :title="t('editor.overridesTab')"
        >
          <InteractionOverrides
            :editing="props.editing"
            :index="props.index"
            :inherited-timeout="props.inheritedTimeout"
            kind="fill"
            :scroll-into-view="props.step.scrollIntoView !== false"
            :timeout="props.step.timeout"
            @apply="applyOverrides"
          />
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
