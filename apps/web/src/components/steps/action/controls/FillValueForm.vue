<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import { parseVariableTemplate } from '@stagehand/plan-schema';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import { containsVariableToken } from '../../../../services/tokenValueService';
import HiddenTokenValue from '../../../variables/controls/HiddenTokenValue.vue';
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';

const props = defineProps<{ editing: boolean; index: number; planLocale: string; value: string; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:value': [value: string]; valid: [valid: boolean] }>();
const { t } = useTranslation();
const text = ref(props.value);
const blurred = ref(false);

/*
Checks the Fill value and its variable-token syntax.
---
Inputs: The locally edited text.
---
Output: Whether the value can be applied.
*/
const valid = computed(
  () => text.value.trim().length > 0 && parseVariableTemplate(text.value).valid
);
watch(valid, (value) => emit('valid', value), { immediate: true });
watch(() => props.value, (value) => { text.value = value; });

/*
Updates the local Step draft with authored text.
---
Inputs: The current text field value.
---
Output: A tokenized or literal string for the parent form.
*/
function updateValue(): void {
  emit('update:value', text.value);
}
</script>

<template>
  <div>
    <template
      v-if="props.editing"
    >
      <label
        class="form-label mt-3"
        :for="`type-text-${props.index}`"
      >{{ t('editor.value') }}</label>
      <HiddenTokenValue
        v-if="!editorFeatures.variables && containsVariableToken(text)"
        :text="text"
      />
      <template
        v-else
      >
        <input
          v-model="text"
          :id="`type-text-${props.index}`"
          :class="['form-control', { 'is-invalid': blurred && !valid }]"
          @blur="blurred = true"
          @input="updateValue"
        />
        <VariableTokenCompletion
          :target-id="`type-text-${props.index}`"
          :variables="props.variables"
          :locale="props.planLocale"
        />
        <div
          v-if="blurred && !valid"
          class="invalid-feedback d-block"
        >{{ t('editor.valueRequired') }}</div>
      </template>
    </template>
    <dl
      v-else
    >
      <dt>{{ t('editor.value') }}</dt>
      <dd><HiddenTokenValue
        v-if="!editorFeatures.variables && containsVariableToken(text)"
        :text="text"
      /><template
        v-else
      >{{ text }}</template></dd>
    </dl>
  </div>
</template>
