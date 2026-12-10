<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { DelayWaitDraft } from '../models/delayWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: DelayWaitDraft; validationRequested?: boolean }>();
const emit = defineEmits<{ update: [item: DelayWaitDraft] }>();
const { t } = useTranslation();
const delayWasBlurred = ref(false);

/*
Reads a numeric field while preserving an empty or invalid value for validation.
---
Inputs: A number-input event.
---
Output: A numeric input value or zero for an empty field.
*/
function readNumber(event: Event): number {
  const value = (event.target as HTMLInputElement).value;
  return value === '' ? 0 : Number(value);
}

/*
Marks the delay field as ready to display validation feedback.
---
Inputs: The Delay field blur event.
---
Output: Enables Delay feedback for the local wait form.
*/
function validateDelay(): void {
  delayWasBlurred.value = true;
}

/*
Updates the local Wait description without changing its other fields.
---
Inputs: Text entered into the optional description field.
---
Output: A replacement draft with empty descriptions omitted.
*/
function updateDescription(event: Event): void {
  const description = (event.target as HTMLTextAreaElement).value;
  const next = { ...props.item };
  if (description.trim() === '') {
    delete next.description;
  } else {
    next.description = description;
  }
  emit('update', next);
}

</script>

<template>
  <article
    class="card shadow-sm bg-body-tertiary"
  >
    <div
      class="card-body"
    >
      <template
        v-if="props.editing"
      >
        <label
          class="form-label"
          :for="`${props.idPrefix}-description`"
        >{{ t('editor.descriptionOptional') }}</label>
        <textarea
          :id="`${props.idPrefix}-description`"
          class="form-control mb-3"
          :value="props.item.description ?? ''"
          @input="updateDescription"
        ></textarea>
      </template>
      <dl
        v-else-if="props.item.description"
        class="mb-3"
      >
        <dt>{{ t('editor.description') }}</dt>
        <dd
          class="mb-0 text-break"
        >{{ props.item.description }}</dd>
      </dl>
      <template
        v-if="props.editing"
      >
        <label
          class="form-label"
          :for="`${props.idPrefix}-delay`"
        >{{ t('editor.delayMilliseconds') }}</label>
        <input
          :id="`${props.idPrefix}-delay`"
          :class="['form-control', { 'is-invalid': (props.validationRequested || delayWasBlurred) && (!Number.isInteger(props.item.delay) || props.item.delay < 1 || props.item.delay > 30_000) }]"
          min="1"
          max="30000"
          type="number"
          :value="props.item.delay"
          @blur="validateDelay"
          @input="emit('update', { ...props.item, delay: readNumber($event) })"
        />
        <div
          v-if="(props.validationRequested || delayWasBlurred) && (!Number.isInteger(props.item.delay) || props.item.delay < 1 || props.item.delay > 30_000)"
          class="invalid-feedback d-block"
        >{{ t('editor.delayInvalid') }}</div>
      </template>
      <dl
        v-else
        class="mb-0"
      >
        <dt>{{ t('editor.delayMilliseconds') }}</dt>
        <dd
          class="mb-0"
        >{{ props.item.delay }}</dd>
      </dl>
    </div>
  </article>
</template>
