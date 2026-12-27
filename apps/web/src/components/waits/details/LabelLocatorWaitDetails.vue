<script setup lang="ts">
import VariableTokenCompletion from '../../variables/controls/VariableTokenCompletion.vue';
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import WaitDurationLabel from '../WaitDurationLabel.vue';
import type { LabelLocatorWaitDraft } from '../models/labelLocatorWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: LabelLocatorWaitDraft; validationRequested?: boolean }>();
const emit = defineEmits<{ update: [item: LabelLocatorWaitDraft] }>();
const { t } = useTranslation();
const fieldBlurred = ref(false);
const timeoutBlurred = ref(false);

/*
Updates the label locator.
---
Inputs: The locator input.
---
Output: A replacement local draft.
*/
function updateField(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  emit('update', { ...props.item, waitFor: { ...props.item.waitFor, label: value } });
}

/*
Updates the optional wait description.
---
Inputs: The description input.
---
Output: A replacement local draft.
*/
function updateDescription(event: Event): void {
  const value = (event.target as HTMLTextAreaElement).value;
  const next = { ...props.item };
  if (value.trim() === '') {
    delete next.description;
  } else {
    next.description = value;
  }
  emit('update', next);
}

/*
Updates the optional timeout.
---
Inputs: The timeout input.
---
Output: A replacement local draft.
*/
function updateTimeout(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  const { timeout: _, ...rest } = props.item;
  emit('update', value === '' ? rest : { ...rest, timeout: Number(value) });
}
</script>

<template>
  <div>
    <template
      v-if="props.editing"
    >
      <label
        class="form-label"
        :for="`${props.idPrefix}-description`"
      >{{ t('editor.description') }}</label>
      <textarea
        :id="`${props.idPrefix}-description`"
        class="form-control mb-3"
        :value="props.item.description ?? ''"
        @input="updateDescription"
      ></textarea>
      <label
        class="form-label"
        :for="`${props.idPrefix}-label`"
      >{{ t('editor.label') }}</label>
      <input
        :id="`${props.idPrefix}-label`"
        :class="['form-control', { 'is-invalid': (props.validationRequested || fieldBlurred) && !props.item.waitFor.label.trim() }]"
        :value="props.item.waitFor.label"
        @blur="fieldBlurred = true"
        @input="updateField"
      />
      <VariableTokenCompletion
        :target-id="`${props.idPrefix}-label`"
        exclude-protected
      />
      <div
        v-if="(props.validationRequested || fieldBlurred) && !props.item.waitFor.label.trim()"
        class="invalid-feedback d-block"
      >{{ t('editor.labelRequired') }}</div>
      <label
        class="form-label mt-3"
        :for="`${props.idPrefix}-timeout`"
      ><WaitDurationLabel
          :label="t('editor.stepTimeout')"
        /></label>
      <input
        :id="`${props.idPrefix}-timeout`"
        :class="['form-control', { 'is-invalid': (props.validationRequested || timeoutBlurred) && props.item.timeout !== undefined && (!Number.isInteger(props.item.timeout) || props.item.timeout < 1) }]"
        min="1"
        type="number"
        :value="props.item.timeout"
        @blur="timeoutBlurred = true"
        @input="updateTimeout"
      />
      <div
        v-if="(props.validationRequested || timeoutBlurred) && props.item.timeout !== undefined && (!Number.isInteger(props.item.timeout) || props.item.timeout < 1)"
        class="invalid-feedback d-block"
      >{{ t('editor.stepTimeoutInvalid') }}</div>
    </template>
    <dl
      v-else
      class="mb-0"
    >
      <template
        v-if="props.item.description"
      >
        <dt>{{ t('editor.description') }}</dt>
        <dd class="text-break">{{ props.item.description }}</dd>
      </template>
      <dt>{{ t('editor.label') }}</dt>
      <dd class="text-break">{{ props.item.waitFor.label }}</dd>
      <template
        v-if="props.item.timeout !== undefined"
      >
        <dt><WaitDurationLabel
          :label="t('editor.stepTimeout')"
        /></dt>
        <dd>{{ props.item.timeout }}</dd>
      </template>
    </dl>
  </div>
</template>
