<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import VariableDetails from '../../../variables/details/VariableDetails.vue';
import VariableWatermark from '../../../variables/controls/VariableWatermark.vue';
import HiddenVariableValue from '../../../variables/controls/HiddenVariableValue.vue';
import { splitNavigateAddress, type NavigateAddressInput } from '../models/navigateAddress';

const props = defineProps<{ editing: boolean; index: number; planLocale: string; value: string | { var: string }; variables: Record<string, VariableDefinitionDraft>; label?: string; protocol?: 'http://' | 'https://' }>();
const emit = defineEmits<{ 'update:value': [value: string | { var: string }]; 'update:address': [value: string, protocol: 'http://' | 'https://']; valid: [valid: boolean] }>();
const { t } = useTranslation();
const text = ref(typeof props.value === 'string' ? props.value : '');
const variable = ref(typeof props.value === 'object' ? props.value.var : '');
const useVariable = ref(typeof props.value === 'object');
const blurred = ref(false);
const showOtherVariables = ref(false);

/*
Checks whether the selected Type text can be applied.
---
Inputs: The local value or selected variable and available variables.
---
Output: Whether the Type text is valid.
*/
const valid = computed(
  () => useVariable.value ? Object.hasOwn(props.variables, variable.value) && (!props.protocol || compatibleVariables.value.some(([name]) => name === variable.value)) : props.protocol ? isValidAddress(text.value) : text.value.trim().length > 0
);

/*
Checks a Navigate address without its separately selected protocol.
---
Inputs: A local address and the selected protocol.
---
Output: Whether the address is valid for a Navigate Step.
*/
function isValidAddress(value: string): boolean {
  try {
    const parsed = new URL(`${props.protocol}${value}`);
    return !/^(?:\/|\.{1,2}(?:\/|$))/.test(value) && !/\s/.test(value) && !/^[a-z][a-z0-9+.-]*:\/\//i.test(value) && parsed.hostname !== '';
  } catch {
    return false;
  }
}

/*
Lists variables compatible with the current field.
---
Inputs: Plan variables and the optional Navigate protocol.
---
Output: Available variables in name order.
*/
const compatibleVariables = computed(
  () => Object.entries(props.variables).filter(([, definition]) => !props.protocol || (definition.type !== 'date' && typeof definition.default !== 'boolean' && typeof definition.default !== 'number')).sort(([left], [right]) => left.localeCompare(right))
);

/*
Lists the selected variable or the available alternatives in name order.
---
Inputs: The variable definitions, current selection, and visibility toggle.
---
Output: Variable cards to display.
*/
const visibleVariables = computed(
  () => compatibleVariables.value.filter(([name]) => showOtherVariables.value || !Object.hasOwn(props.variables, variable.value) || name === variable.value)
);
watch(valid, (value) => emit('valid', value), { immediate: true });
watch([() => typeof props.value, () => typeof props.value === 'string' ? props.value : props.value.var], ([kind, value]) => {
  if (kind === 'string') {
    text.value = value;
    useVariable.value = false;
  } else {
    variable.value = value;
    useVariable.value = true;
  }
});

/*
Sends the edited value to the local Type draft.
---
Inputs: The selected source and its current value.
---
Output: A literal or variable reference for the parent form.
*/
function updateValue(): void {
  emit('update:value', useVariable.value ? { var: variable.value } : text.value);
}

/*
Updates a literal value and separates an entered Navigate protocol.
---
Inputs: A text field input event and the current field type.
---
Output: A local value update, with an atomic Navigate protocol update when needed.
*/
function updateText(event: Event): void {
  const input = event.target as HTMLInputElement;
  const result: NavigateAddressInput = props.protocol === undefined ? { address: input.value } : splitNavigateAddress(input.value);
  text.value = result.address;
  if (result.protocol !== undefined) {
    input.value = result.address;
    emit('update:address', result.address, result.protocol);
    return;
  }
  updateValue();
}

/*
Switches between a literal value and a variable reference.
---
Inputs: The checkbox's selected state.
---
Output: The selected local form and its corresponding draft value.
*/
function changeSource(event: Event): void {
  useVariable.value = (event.target as HTMLInputElement).checked;
  blurred.value = false;
  updateValue();
}
</script>

<template>
  <div>
    <template
      v-if="props.editing"
    >
      <div
        v-if="editorFeatures.variables"
        class="form-check form-switch mt-3"
      >
        <input
          :id="`type-source-${props.index}`"
          class="form-check-input"
          type="checkbox"
          :checked="useVariable"
          @change="changeSource"
        />
        <label
          class="form-check-label"
          :for="`type-source-${props.index}`"
        >{{ t('editor.useVariable') }}</label>
      </div>
      <label
        v-if="!useVariable"
        class="form-label mt-3"
        :for="`type-text-${props.index}`"
      ><abbr
        v-if="props.protocol"
        :title="t('editor.urlExpansion')"
      >{{ t('editor.urlLabel') }}</abbr><template
        v-else
      >{{ props.label ?? t('editor.text') }}</template></label>
      <input
        v-if="!useVariable"
        v-model="text"
        :id="`type-text-${props.index}`"
        :class="['form-control', { 'is-invalid': blurred && !valid }]"
        @blur="blurred = true"
        @input="updateText"
      />
      <fieldset
        v-else-if="editorFeatures.variables"
        class="mt-3"
      >
        <legend
          class="fs-6"
        >{{ t('editor.selectVariable') }}</legend>
        <p
          v-if="variable && !Object.hasOwn(props.variables, variable)"
          class="text-danger"
        >{{ t('editor.variableUnavailable', { name: variable }) }}</p>
        <p
        v-if="compatibleVariables.length === 0"
          class="text-body-secondary"
        >{{ t('editor.noVariables') }}</p>
        <div
          v-if="Object.hasOwn(props.variables, variable) && compatibleVariables.length > 1"
          class="form-check form-switch mb-3"
        >
          <input
            v-model="showOtherVariables"
            :id="`type-other-variables-${props.index}`"
            class="form-check-input"
            type="checkbox"
          />
          <label
            class="form-check-label"
            :for="`type-other-variables-${props.index}`"
          >{{ t('editor.showOtherVariables') }}</label>
        </div>
        <div
          class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"
        >
          <div
            v-for="[variableName, definition] in visibleVariables"
            :key="variableName"
            class="col"
          >
            <label
              :class="['card h-100 bg-body shadow-sm overflow-hidden', { 'border-primary': variableName === variable }]"
            >
              <VariableWatermark
                :definition="definition"
              />
              <div
                class="card-body position-relative"
              >
                <input
                  v-model="variable"
                  class="form-check-input float-end"
                  type="radio"
                  :name="`type-variable-${props.index}`"
                  :value="variableName"
                  @blur="blurred = true"
                  @change="showOtherVariables = false; updateValue()"
                />
                <VariableDetails
                  :definition="definition"
                  :name="variableName"
                  :plan-locale="props.planLocale"
                />
              </div>
            </label>
          </div>
        </div>
      </fieldset>
      <HiddenVariableValue
        v-else
        :name="variable"
      />
      <div
        v-if="blurred && !valid"
        class="invalid-feedback d-block"
      >{{ t(useVariable ? 'editor.variableRequired' : props.protocol ? 'editor.navigateUrlInvalid' : props.label === t('editor.label') ? 'editor.labelRequired' : props.label === t('editor.value') ? 'editor.valueRequired' : 'editor.textRequired') }}</div>
    </template>
    <dl
      v-else
    >
      <dt><abbr
        v-if="props.protocol"
        :title="t('editor.urlExpansion')"
      >{{ t('editor.urlLabel') }}</abbr><template
        v-else
      >{{ props.label ?? t('editor.text') }}</template></dt>
      <dd>
        <template
          v-if="props.protocol"
        >{{ props.protocol }}</template>
        <HiddenVariableValue
          v-if="!editorFeatures.variables && typeof props.value !== 'string'"
          :name="props.value.var"
        />
        <template
          v-else
        >{{ typeof props.value === 'string' ? props.value : `${t('editor.variable')}: ${props.value.var}` }}</template>
      </dd>
    </dl>
  </div>
</template>
