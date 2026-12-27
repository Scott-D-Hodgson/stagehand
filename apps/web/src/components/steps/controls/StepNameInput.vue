<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';

const props = defineProps<{ modelValue: string; id: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const { t } = useTranslation();
const touched = ref(false);

/*
Shows required-name feedback after the field loses focus.
---
Inputs: The focus transition from the name field.
---
Output: Validation feedback unless the form is being dismissed.
*/
function validateOnBlur(event: FocusEvent): void {
  const target = event.relatedTarget;
  if (target instanceof Element && target.closest('.modal-header .btn-close, .modal-footer button[type="button"]')) return;
  touched.value = true;
}

/*
Clears visible validation when the surrounding form is reset.
---
Inputs: A reset request from the owning dialog.
---
Output: A pristine name field.
*/
function resetValidation(): void {
  touched.value = false;
}

defineExpose({ resetValidation });
</script>

<template>
  <div
    class="mb-3"
  >
    <label
      class="form-label"
      :for="props.id"
    >{{ t('editor.name') }}</label>
    <input
      :id="props.id"
      :class="['form-control', { 'is-invalid': touched && !props.modelValue.trim() }]"
      :value="props.modelValue"
      :aria-invalid="touched && !props.modelValue.trim()"
      :aria-describedby="touched && !props.modelValue.trim() ? `${props.id}-error` : undefined"
      required
      @blur="validateOnBlur"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <div
      v-if="touched && !props.modelValue.trim()"
      :id="`${props.id}-error`"
      class="invalid-feedback d-block"
    >{{ t('editor.stepNameRequired') }}</div>
  </div>
</template>
