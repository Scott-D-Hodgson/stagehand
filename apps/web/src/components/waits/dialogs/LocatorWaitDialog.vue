<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { LocatorWaitDraft } from '../models/locatorWaitDraft';

const emit = defineEmits<{ close: []; save: [item: LocatorWaitDraft] }>();
const { t } = useTranslation();
const item = ref<{ waitFor: { role: string; name?: string }; timeout?: number }>({ waitFor: { role: '' } });
const locatorType = ref<'role' | 'css' | 'xpath' | 'label'>('role');
const css = ref('');
const xpath = ref('');
const label = ref('');
const innerText = ref('');
const innerTextBlurred = ref(false);
const blurred = ref(false);

/*
Checks the Locator wait's optional timeout.
---
Inputs: The current timeout value.
---
Output: Whether the timeout cannot be saved.
*/
const invalidTimeout = computed(
  () => item.value.timeout !== undefined && (!Number.isInteger(item.value.timeout) || item.value.timeout < 1)
);

/*
Emits a locator wait without blank optional fields.
---
Inputs: The validated local form.
---
Output: A wait with omitted empty optional properties.
*/
function save(): void {
  const { name, role } = item.value.waitFor;
  const waitFor = locatorType.value === 'css' ? { css: css.value, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'xpath' ? { xpath: xpath.value, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'label' ? { label: label.value } : { role, ...(name ? { name } : {}) };
  emit('save', { waitFor, ...(item.value.timeout === undefined ? {} : { timeout: item.value.timeout }) });
}

const element = ref<HTMLElement>();
const showErrors = ref(false);
const closing = ref(false);
let saved = false;
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Validates the wait before closing its dialog.
---
Inputs: The current form values.
---
Output: Validation feedback or a pending save.
*/
function submit(): void {
  showErrors.value = true;
  if (!((locatorType.value === 'role' ? item.value.waitFor.role : locatorType.value === 'css' ? css.value : locatorType.value === 'xpath' ? xpath.value : label.value).trim() === '' || invalidTimeout.value || ((locatorType.value === 'css' || locatorType.value === 'xpath') && innerText.value !== '' && innerText.value.trim() === ''))) {
    saved = true;
    modal?.hide();
  }
}

/*
Resets the wait form and validation feedback.
---
Inputs: A reset action.
---
Output: Default form values without visible errors.
*/
function reset(): void {
  item.value = { waitFor: { role: '' } };
  locatorType.value = 'role';
  css.value = '';
  xpath.value = '';
  label.value = '';
  innerText.value = '';
  innerTextBlurred.value = false;
  blurred.value = false;
  showErrors.value = false;
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(element.value!, { backdrop: 'static' });
  element.value?.addEventListener('shown.bs.modal', () => element.value?.querySelector<HTMLElement>('input, select')?.focus(), { once: true });
  element.value?.addEventListener('hide.bs.modal', () => { closing.value = true; }, { once: true });
  element.value?.addEventListener('hidden.bs.modal', () => {
    if (saved) {
      save();
    } else {
      emit('close');
    }
  }, { once: true });
  modal.show();
});
onBeforeUnmount(() => modal?.dispose());
</script>

<template>
  <div
    ref="element"
    class="modal fade"
    tabindex="-1"
    aria-labelledby="wait-item-heading"
    aria-hidden="true"
  >
    <div
      class="modal-dialog modal-dialog-centered"
    >
      <form
        class="modal-content"
        novalidate
        @submit.prevent="submit"
      >
        <div
          class="modal-header"
        >
          <h2
            id="wait-item-heading"
            class="h5 modal-title"
          >{{ t('editor.waitForLocator') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @mousedown="closing = true"
            @click="modal?.hide()"
          ></button>
        </div>
        <div
          class="modal-body"
        >
          <label
            class="form-label"
            for="wait-locator-type"
          >{{ t('editor.locatorType') }}</label>
          <select
            v-model="locatorType"
            id="wait-locator-type"
            class="form-select mb-3"
            @change="blurred = false"
          >
            <option
              value="role"
            >{{ t('editor.role') }}</option>
            <option
              value="css"
            >{{ t('editor.cssSelector') }}</option>
            <option
              value="xpath"
            >{{ t('editor.xpathSelector') }}</option>
            <option
              value="label"
            >{{ t('editor.label') }}</option>
          </select>
          <template
            v-if="locatorType === 'role'"
          >
          <label
            class="form-label"
            for="wait-locator-role"
          >{{ t('editor.role') }}</label>
          <input
            v-model="item.waitFor.role"
            id="wait-locator-role"
            :class="['form-control', { 'is-invalid': (blurred || showErrors) && !item.waitFor.role.trim() }]"
            required
            @blur="blurred = !closing"
          />
          <div
            v-if="(blurred || showErrors) && !item.waitFor.role.trim()"
            class="invalid-feedback"
          >{{ t('editor.roleRequired') }}</div>
          <label
            class="form-label mt-3"
            for="wait-locator-name"
          >{{ t('editor.accessibleName') }}</label>
          <input
            id="wait-locator-name"
            class="form-control"
            :value="item.waitFor.name"
            @input="item.waitFor.name = ($event.target as HTMLInputElement).value || undefined"
          />
          </template>
          <template
            v-else-if="locatorType === 'css'"
          >
            <label
              class="form-label"
              for="wait-locator-css"
            >{{ t('editor.cssSelector') }}</label>
            <input
              v-model="css"
              id="wait-locator-css"
              :class="['form-control', { 'is-invalid': (blurred || showErrors) && !css.trim() }]"
              required
              @blur="blurred = !closing"
            />
            <div
              v-if="(blurred || showErrors) && !css.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.cssSelectorRequired') }}</div>
          </template>
          <template
            v-else-if="locatorType === 'xpath'"
          >
            <label
              class="form-label"
              for="wait-locator-xpath"
            >{{ t('editor.xpathSelector') }}</label>
            <input
              v-model="xpath"
              id="wait-locator-xpath"
              :class="['form-control', { 'is-invalid': (blurred || showErrors) && !xpath.trim() }]"
              required
              @blur="blurred = !closing"
            />
            <div
              v-if="(blurred || showErrors) && !xpath.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.xpathSelectorRequired') }}</div>
          </template>
          <template
            v-else
          >
            <label
              class="form-label"
              for="wait-locator-label"
            >{{ t('editor.label') }}</label>
            <input
              v-model="label"
              id="wait-locator-label"
              :class="['form-control', { 'is-invalid': (blurred || showErrors) && !label.trim() }]"
              required
              @blur="blurred = !closing"
            />
            <div
              v-if="(blurred || showErrors) && !label.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.labelRequired') }}</div>
          </template>
          <template
            v-if="locatorType === 'css' || locatorType === 'xpath'"
          >
            <label
              class="form-label mt-3"
              for="wait-locator-inner-text"
            >{{ t('editor.innerTextOptional') }}</label>
            <input
              v-model="innerText"
              id="wait-locator-inner-text"
              :class="['form-control', { 'is-invalid': (innerTextBlurred || showErrors) && innerText !== '' && !innerText.trim() }]"
              @blur="innerTextBlurred = !closing"
            />
            <div
              v-if="(innerTextBlurred || showErrors) && innerText !== '' && !innerText.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.innerTextInvalid') }}</div>
          </template>
          <label
            class="form-label mt-3"
            for="wait-timeout"
          >{{ t('editor.stepTimeout') }}</label>
          <input
            id="wait-timeout"
            class="form-control"
            :class="{ 'is-invalid': (blurred || showErrors) && invalidTimeout }"
            min="1"
            type="number"
            :value="item.timeout"
            @blur="blurred = !closing"
            @input="item.timeout = ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value)"
          />
          <div
            v-if="(blurred || showErrors) && invalidTimeout"
            class="invalid-feedback"
          >{{ t('editor.stepTimeoutInvalid') }}</div>
        </div>
        <div
          class="modal-footer"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="reset"
          >{{ t('editor.reset') }}</button>
          <button
            class="btn btn-outline-secondary"
            type="button"
            @mousedown="closing = true"
            @click="modal?.hide()"
          >{{ t('editor.cancel') }}</button>
          <button
            class="btn btn-primary"
            type="submit"
            :disabled="!(locatorType === 'role' ? item.waitFor.role : locatorType === 'css' ? css : locatorType === 'xpath' ? xpath : label).trim() || invalidTimeout || ((locatorType === 'css' || locatorType === 'xpath') && innerText !== '' && !innerText.trim())"
          >{{ t('editor.add') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
