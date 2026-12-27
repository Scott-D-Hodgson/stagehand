<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useTranslation } from 'i18next-vue';
import { parseVariableTemplate } from '@stagehand/plan-schema';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import { containsVariableToken } from '../../../../services/tokenValueService';
import HiddenTokenValue from '../../../variables/controls/HiddenTokenValue.vue';
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';
import { splitNavigateAddress, type NavigateAddressInput } from '../models/navigateAddress';

const props = defineProps<{ editing: boolean; index: number; planLocale: string; value: string; variables: Record<string, VariableDefinitionDraft>; label?: string; protocol?: 'http://' | 'https://' }>();
const emit = defineEmits<{ 'update:value': [value: string]; 'update:address': [value: string, protocol: 'http://' | 'https://']; valid: [valid: boolean] }>();
const { t } = useTranslation();
const text = ref(props.value);
const blurred = ref(false);

/*
Checks an authored Navigate address using safe placeholder tokens.
---
Inputs: The local address and selected protocol.
---
Output: Whether the address has a plausible host and valid token syntax.
*/
function isValidAddress(value: string): boolean {
  try {
    const template = parseVariableTemplate(value);
    if (!template.valid) return false;
    const address = template.parts.map((part) => part.kind === 'text' ? part.value : 'example').join('');
    const parsed = new URL(`${props.protocol}${address}`);
    return !/^(?:\/|\.{1,2}(?:\/|$))/.test(address) && !/\s/.test(address) && !/^[a-z][a-z0-9+.-]*:\/\//i.test(address) && parsed.hostname !== '';
  } catch {
    return false;
  }
}

/*
Checks the text or Navigate address before enabling Apply.
---
Inputs: The locally edited text and optional protocol.
---
Output: Whether the value can be applied.
*/
const valid = computed(
  () => props.protocol ? isValidAddress(text.value) : text.value.trim().length > 0 && parseVariableTemplate(text.value).valid
);
watch(valid, (value) => emit('valid', value), { immediate: true });
watch(() => props.value, (value) => { text.value = value; });

/*
Updates the local Step draft with authored text.
---
Inputs: The current local text value.
---
Output: A literal or tokenized string for the parent form.
*/
function updateValue(): void {
  emit('update:value', text.value);
}

/*
Separates a pasted Navigate protocol before updating the local form.
---
Inputs: A text-field input event and the current field type.
---
Output: A local value update and, when provided, a protocol update.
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
</script>

<template>
  <div>
    <template
      v-if="props.editing"
    >
      <label
        class="form-label mt-3"
        :for="`type-text-${props.index}`"
      ><abbr
        v-if="props.protocol"
        :title="t('editor.urlExpansion')"
      >{{ t('editor.urlLabel') }}</abbr><template
        v-else
      >{{ props.label ?? t('editor.text') }}</template></label>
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
          @input="updateText"
        />
        <VariableTokenCompletion
          :target-id="`type-text-${props.index}`"
          :variables="props.variables"
          :locale="props.planLocale"
          :exclude-protected="props.protocol !== undefined"
        />
        <div
          v-if="blurred && !valid"
          class="invalid-feedback d-block"
        >{{ t(props.protocol ? 'editor.navigateUrlInvalid' : props.label === t('editor.label') ? 'editor.labelRequired' : props.label === t('editor.value') ? 'editor.valueRequired' : 'editor.textRequired') }}</div>
      </template>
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
      <dd><template
        v-if="props.protocol"
      >{{ props.protocol }}</template><HiddenTokenValue
        v-if="!editorFeatures.variables && containsVariableToken(text)"
        :text="text"
      /><template
        v-else
      >{{ text }}</template></dd>
    </dl>
  </div>
</template>
