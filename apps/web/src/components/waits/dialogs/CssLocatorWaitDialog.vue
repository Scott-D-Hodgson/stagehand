<script setup lang="ts">
import VariableTokenCompletion from '../../variables/controls/VariableTokenCompletion.vue';
import AcronymText from '../../controls/AcronymText.vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import WaitDurationLabel from '../WaitDurationLabel.vue';
import type { CssLocatorWaitDraft } from '../models/cssLocatorWaitDraft';

const emit = defineEmits<{ close: []; save: [item: CssLocatorWaitDraft] }>();
const { t } = useTranslation();
const value = ref('');
const timeout = ref<number>();
const innerText = ref('');
const innerTextBlurred = ref(false);
const blurred = ref(false);
const closing = ref(false);
const element = ref<HTMLElement>();
let saved = false;
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Checks whether the css wait form can be saved.
---
Inputs: The local locator and optional timeout.
---
Output: Whether the form is invalid.
*/
const invalid = computed(
  () => !value.value.trim() || (timeout.value !== undefined && (!Number.isInteger(timeout.value) || timeout.value < 1)) || (innerText.value !== '' && innerText.value.trim() === '')
);

/*
Validates and closes the dialog for saving.
---
Inputs: The current local form.
---
Output: A pending save when valid.
*/
function submit(): void {
  blurred.value = true;
  innerTextBlurred.value = true;
  if (!invalid.value) {
    saved = true;
    modal?.hide();
  }
}

/*
Resets the css wait form.
---
Inputs: A reset action.
---
Output: Empty fields and cleared feedback.
*/
function reset(): void {
  value.value = '';
  timeout.value = undefined;
  innerText.value = '';
  innerTextBlurred.value = false;
  blurred.value = false;
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(element.value!, { backdrop: 'static' });
  element.value?.addEventListener('shown.bs.modal', () => element.value?.querySelector<HTMLElement>('input')?.focus(), { once: true });
  element.value?.addEventListener('hide.bs.modal', () => { closing.value = true; }, { once: true });
  element.value?.addEventListener('hidden.bs.modal', () => {
    if (saved) {
      emit('save', { waitFor: { ...(innerText.value ? { innerText: innerText.value } : {}), css: value.value }, ...(timeout.value === undefined ? {} : { timeout: timeout.value }) });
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
          >
            <AcronymText
              :text="t('editor.waitForCssLocator')"
            />
          </h2>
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
            for="wait-locator-css"
          >
            <AcronymText
              :text="t('editor.cssSelector')"
            />
          </label>
          <input
            v-model="value"
            id="wait-locator-css"
            :class="['form-control', { 'is-invalid': blurred && !value.trim() }]"
            @blur="blurred = !closing"
          />
          <VariableTokenCompletion
            target-id="wait-locator-css"
            exclude-protected
          />
          <div
            v-if="blurred && !value.trim()"
            class="invalid-feedback d-block"
          >
            <AcronymText
              :text="t('editor.cssSelectorRequired')"
            />
          </div>
          <label
            class="form-label mt-3"
            for="wait-locator-inner-text"
          >{{ t('editor.innerTextOptional') }}</label>
          <input
            v-model="innerText"
            id="wait-locator-inner-text"
            :class="['form-control', { 'is-invalid': innerTextBlurred && innerText !== '' && !innerText.trim() }]"
            @blur="innerTextBlurred = !closing"
          />
          <VariableTokenCompletion
            target-id="wait-locator-inner-text"
            exclude-protected
          />
          <div
            v-if="innerTextBlurred && innerText !== '' && !innerText.trim()"
            class="invalid-feedback d-block"
          >{{ t('editor.innerTextInvalid') }}</div>
          <label
            class="form-label mt-3"
            for="wait-timeout"
          ><WaitDurationLabel
            :label="t('editor.stepTimeout')"
          /></label>
          <input
            id="wait-timeout"
            :class="['form-control', { 'is-invalid': blurred && timeout !== undefined && (!Number.isInteger(timeout) || timeout < 1) }]"
            min="1"
            type="number"
            :value="timeout"
            @blur="blurred = !closing"
            @input="timeout = ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value)"
          />
          <div
            v-if="blurred && timeout !== undefined && (!Number.isInteger(timeout) || timeout < 1)"
            class="invalid-feedback d-block"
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
            :disabled="invalid"
          >{{ t('editor.add') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
