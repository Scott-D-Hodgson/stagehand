<script setup lang="ts">
import { computed, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import LocatorDetails from '../../controls/LocatorDetails.vue';
import StepAccordionItem from '../controls/StepAccordionItem.vue';
import InteractionOverrides from '../controls/InteractionOverrides.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import type { SelectOptionStepDraft } from '../models/selectOptionStepDraft';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import TypeTextForm from '../controls/TypeTextForm.vue';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: SelectOptionStepDraft; planLocale: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; 'update:step': [step: SelectOptionStepDraft]; 'save:locator': [locator: Record<string, string>]; save: [defaultPanel?: boolean] }>();
const { t } = useTranslation();
const valueValid = ref(false);

/*
Determines the current Select option mode.
---
Inputs: The local Step's mutually exclusive selection fields.
---
Output: The active Value or Label selection mode.
*/
const selectionMode = computed(
  () => props.step.value === undefined ? 'label' : 'value'
);

/*
Reads the current literal or variable selection safely.
---
Inputs: The local Step's Value or Label field.
---
Output: A selection usable by the local form.
*/
const selection = computed<string | { var: string }>(
  () => {
    const value = props.step.value ?? props.step.label;
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value !== null && 'var' in value && typeof value.var === 'string') return { var: value.var };
    return '';
  }
);

/*
Updates the selected option without retaining the opposite selection field.
---
Inputs: A selection mode and its literal or variable value.
---
Output: A replacement Step draft with exactly one selection field.
*/
function updateSelection(mode: 'value' | 'label', selection: string | { var: string }): void {
  const next = { ...props.step, [mode]: selection };
  delete next[mode === 'value' ? 'label' : 'value'];
  emit('update:step', next);
}

/*
Applies the validated overrides to the owning Select option Step.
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
    aria-label="Select option step details"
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
          id="select-option-locator"
          :title="t('editor.locator')"
        >
          <LocatorDetails
            :editing="props.editing"
            :locator="props.step.locator"
            @save="emit('save:locator', $event)"
          />
        </StepAccordionItem>
        <StepAccordionItem
          id="select-option-value"
          :title="t('editor.selection')"
        >
          <template
            v-if="props.editing"
          >
            <fieldset>
              <legend
                class="fs-6"
              >{{ t('editor.selectOptionBy') }}</legend>
              <div
                v-for="mode in (['value', 'label'] as const)"
                :key="mode"
                class="form-check form-check-inline"
              >
                <input
                  :id="`select-mode-${mode}-${props.index}`"
                  class="form-check-input"
                  type="radio"
                  :name="`select-mode-${props.index}`"
                  :checked="selectionMode === mode"
                  @change="updateSelection(mode, selection)"
                />
                <label
                  class="form-check-label"
                  :for="`select-mode-${mode}-${props.index}`"
                >{{ t(mode === 'value' ? 'editor.byValue' : 'editor.byLabel') }}</label>
              </div>
            </fieldset>
            <TypeTextForm
              :editing="true"
              :index="props.index"
              :label="t(selectionMode === 'value' ? 'editor.value' : 'editor.label')"
              :plan-locale="props.planLocale"
              :value="selection"
              :variables="props.variables"
              @update:value="updateSelection(selectionMode, $event)"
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
              :label="t(selectionMode === 'value' ? 'editor.value' : 'editor.label')"
              :plan-locale="props.planLocale"
              :value="selection"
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
          id="select-option-overrides"
          :title="t('editor.overridesTab')"
        >
          <InteractionOverrides
            :editing="props.editing"
            :index="props.index"
            :inherited-timeout="props.inheritedTimeout"
            kind="selectOption"
            :scroll-into-view="props.step.scrollIntoView !== false"
            :timeout="props.step.timeout"
            @apply="applyOverrides"
          />
        </StepAccordionItem>
      </template>
    </WaitReferences>
  </section>
</template>
