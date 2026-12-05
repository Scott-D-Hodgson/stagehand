<script setup lang="ts">
import { computed, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { DateVariableDefinitionDraft } from '../../../services/planDraftService';
import { dateFormats, previewDateVariable } from '../../../services/dateVariableService';

const props = defineProps<{ modelValue: DateVariableDefinitionDraft; locale: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: DateVariableDefinitionDraft] }>();
const { t } = useTranslation();
const baseBlurred = ref(false);
const offsetBlurred = ref(false);
const formatBlurred = ref(false);
/*
Checks the local Date form and produces its preview.
---
Inputs: The draft and its plan locale.
---
Output: A formatted preview or a validation failure.
*/
const preview = computed(
  () => previewDateVariable(props.modelValue, props.locale)
);
/*
Checks the default format even when a locale override is active.
---
Inputs: The local Date definition.
---
Output: Whether the base, offset, and default format are valid.
*/
const valid = computed(
  () => previewDateVariable({ ...props.modelValue, locales: {} }, props.locale).resolved
);
/*
Checks whether the selected base is a valid calendar date.
---
Inputs: The current base date.
---
Output: Whether the base can be used.
*/
const baseValid = computed(
  () => previewDateVariable({ type: 'date', base: props.modelValue.base, format: 'yyyy-MM-dd' }, props.locale).resolved
);
/*
Checks whether the current format uses the supported date tokens.
---
Inputs: The entered format.
---
Output: Whether the format can be used.
*/
const formatValid = computed(
  () => previewDateVariable({ type: 'date', base: '2000-01-01', format: props.modelValue.format }, props.locale).resolved
);
/*
Changes one Date form field without mutating the input.
---
Inputs: The changed Date field values.
---
Output: A new local Date definition.
*/
function update(change: Partial<DateVariableDefinitionDraft>): void {
  emit('update:modelValue', { ...props.modelValue, ...change });
}
/*
Changes the offset while retaining a blank value as invalid.
---
Inputs: A number-input event.
---
Output: A numeric or invalid offset in the local form.
*/
function updateOffset(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  update({ offsetDays: value === '' ? Number.NaN : Number(value) });
}
</script>
<template>
  <div>
    <label
      class="form-label mt-3"
      for="date-base-kind"
    >{{ t('editor.dateBase') }}</label>
    <select
      id="date-base-kind"
      class="form-select"
      :value="props.modelValue.base === 'today' ? 'today' : 'static'"
      @change="update({ base: ($event.target as HTMLSelectElement).value === 'today' ? 'today' : '' })"
    >
      <option value="today">{{ t('editor.dateToday') }}</option>
      <option value="static">{{ t('editor.dateStatic') }}</option>
    </select>
    <input
      v-if="props.modelValue.base !== 'today'"
      :class="['form-control', 'mt-2', { 'is-invalid': baseBlurred && !baseValid }]"
      type="date"
      :aria-label="t('editor.dateStatic')"
      :value="props.modelValue.base"
      @blur="baseBlurred = true"
      @input="update({ base: ($event.target as HTMLInputElement).value })"
    />
    <div
      v-if="baseBlurred && !baseValid"
      class="invalid-feedback d-block"
    >{{ t('editor.dateBaseInvalid') }}</div>
    <label
      class="form-label mt-3"
      for="date-offset"
    >{{ t('editor.dateOffset') }}</label>
    <input
      id="date-offset"
      :class="['form-control', { 'is-invalid': offsetBlurred && !Number.isSafeInteger(props.modelValue.offsetDays ?? 0) }]"
      type="number"
      step="1"
      :value="Number.isFinite(props.modelValue.offsetDays ?? 0) ? props.modelValue.offsetDays ?? 0 : ''"
      @blur="offsetBlurred = true"
      @input="updateOffset"
    />
    <div
      v-if="offsetBlurred && !Number.isSafeInteger(props.modelValue.offsetDays ?? 0)"
      class="invalid-feedback d-block"
    >{{ t('editor.dateOffsetInvalid') }}</div>
    <label
      class="form-label mt-3"
      for="date-format-select"
    >{{ t('editor.dateFormat') }}</label>
    <select
      id="date-format-select"
      class="form-select"
      :value="dateFormats.includes(props.modelValue.format as typeof dateFormats[number]) ? props.modelValue.format : 'custom'"
      @change="update({ format: ($event.target as HTMLSelectElement).value === 'custom' ? '' : ($event.target as HTMLSelectElement).value })"
    >
      <option
        v-for="format in dateFormats"
        :key="format"
        :value="format"
      >{{ format }}</option>
      <option value="custom">{{ t('editor.dateCustom') }}</option>
    </select>
    <input
      v-if="!dateFormats.includes(props.modelValue.format as typeof dateFormats[number])"
      :class="['form-control', 'mt-2', { 'is-invalid': formatBlurred && !formatValid }]"
      :aria-label="t('editor.dateCustom')"
      :value="props.modelValue.format"
      @blur="formatBlurred = true"
      @input="update({ format: ($event.target as HTMLInputElement).value })"
    />
    <div
      v-if="!dateFormats.includes(props.modelValue.format as typeof dateFormats[number])"
      class="form-text"
    >{{ t('editor.dateFormatHelp') }}</div>
    <div
      v-if="formatBlurred && !formatValid"
      class="invalid-feedback d-block"
    >{{ t('editor.dateFormatInvalid') }}</div>
    <p
      v-if="valid && preview.resolved"
      class="form-text"
    >{{ t('editor.datePreview', { value: preview.value }) }}</p>
    <p
      v-else-if="(baseBlurred || offsetBlurred || formatBlurred) && baseValid && formatValid && Number.isSafeInteger(props.modelValue.offsetDays ?? 0)"
      class="text-danger mt-2"
    >{{ t('editor.dateInvalid') }}</p>
  </div>
</template>
