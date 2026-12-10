<script setup lang="ts">
import { ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { PageStateWaitDraft } from '../models/pageStateWaitDraft';

const props = defineProps<{ editing: boolean; idPrefix: string; item: PageStateWaitDraft; validationRequested?: boolean }>();
const emit = defineEmits<{ update: [item: PageStateWaitDraft] }>();
const { t } = useTranslation();

const timeoutWasBlurred = ref(false);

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

/*
Updates the optional wait timeout while preserving its wait-specific settings.
---
Inputs: A raw timeout number-input event.
---
Output: A replacement wait draft with its timeout updated or removed.
*/
function updateTimeout(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  const { timeout: _, ...withoutTimeout } = props.item;
  emit('update', value === '' ? withoutTimeout : { ...withoutTimeout, timeout: Number(value) });
}

/*
Marks the optional wait timeout field as ready to display validation feedback.
---
Inputs: The timeout field blur event.
---
Output: Enables timeout feedback for the local wait form.
*/
function validateTimeout(): void {
  timeoutWasBlurred.value = true;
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
          :for="`${props.idPrefix}-state`"
        >{{ t('editor.waitForState') }}</label>
        <select
          :id="`${props.idPrefix}-state`"
          class="form-select"
          :value="props.item.waitForState"
          @change="emit('update', { ...props.item, waitForState: ($event.target as HTMLSelectElement).value as 'domcontentloaded' | 'networkidle' })"
        >
          <option
            value="domcontentloaded"
          >domcontentloaded</option>
          <option
            value="networkidle"
          >networkidle</option>
        </select>
      </template>
      <dl
        v-else
        class="mb-0"
      >
        <dt>{{ t('editor.waitForState') }}</dt>
        <dd
          class="mb-0"
        >{{ props.item.waitForState }}</dd>
      </dl>
      <template
        v-if="props.editing"
      >
        <label
          class="form-label mt-3"
          :for="`${props.idPrefix}-timeout`"
        >{{ t('editor.stepTimeout') }}</label>
        <input
          :id="`${props.idPrefix}-timeout`"
          :class="['form-control', { 'is-invalid': (props.validationRequested || timeoutWasBlurred) && (typeof props.item.timeout !== 'number' || props.item.timeout < 1) }]"
          min="1"
          type="number"
          :value="props.item.timeout"
          @blur="validateTimeout"
          @input="updateTimeout"
        />
        <div
          v-if="(props.validationRequested || timeoutWasBlurred) && (typeof props.item.timeout !== 'number' || props.item.timeout < 1)"
          class="invalid-feedback d-block"
        >{{ t('editor.stepTimeoutInvalid') }}</div>
      </template>
      <dl
        v-else-if="props.item.timeout !== undefined"
        class="mb-0 mt-3"
      >
        <dt>{{ t('editor.stepTimeout') }}</dt>
        <dd
          class="mb-0"
        >{{ props.item.timeout }}</dd>
      </dl>
    </div>
  </article>
</template>
