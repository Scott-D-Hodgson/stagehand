<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import WaitDurationLabel from '../WaitDurationLabel.vue';
import type { PageStateWaitDraft } from '../models/pageStateWaitDraft';

const emit = defineEmits<{ close: []; save: [item: PageStateWaitDraft] }>();
const { t } = useTranslation();
const item = ref<PageStateWaitDraft>({ waitForState: 'domcontentloaded' });
const blurred = ref(false);

/*
Checks the Page-state wait's optional timeout.
---
Inputs: The current timeout value.
---
Output: Whether the timeout cannot be saved.
*/
const invalid = computed(
  () => item.value.timeout !== undefined && (!Number.isInteger(item.value.timeout) || item.value.timeout < 1)
);

/*
Emits a page-state wait without a blank timeout.
---
Inputs: The validated local form.
---
Output: A wait with an optional numeric timeout.
*/
function save(): void {
  emit('save', { waitForState: item.value.waitForState, ...(item.value.timeout === undefined ? {} : { timeout: item.value.timeout }) });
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
  if (!(invalid.value)) {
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
  item.value = { waitForState: 'domcontentloaded' };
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
          >{{ t('editor.waitForState') }}</h2>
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
            for="wait-state"
          >{{ t('editor.state') }}</label>
          <select
            v-model="item.waitForState"
            id="wait-state"
            class="form-select"
          >
            <option
              value="domcontentloaded"
            >domcontentloaded</option>
            <option
              value="networkidle"
            >networkidle</option>
          </select>
          <label
            class="form-label mt-3"
            for="wait-timeout"
          ><WaitDurationLabel
              :label="t('editor.stepTimeout')"
            /></label>
          <input
            id="wait-timeout"
            class="form-control"
            :class="{ 'is-invalid': (blurred || showErrors) && invalid }"
            min="1"
            type="number"
            :value="item.timeout"
            @blur="blurred = !closing"
            @input="item.timeout = ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value)"
          />
          <div
            v-if="(blurred || showErrors) && invalid"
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
          >{{ t('editor.add') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
