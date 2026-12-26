<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import WaitDurationLabel from '../WaitDurationLabel.vue';
import type { DelayWaitDraft } from '../models/delayWaitDraft';

const emit = defineEmits<{ close: []; save: [item: DelayWaitDraft] }>();
const { t } = useTranslation();
const item = ref<DelayWaitDraft>({ delay: 1 });
const blurred = ref(false);

/*
Checks the Delay wait's supported range.
---
Inputs: The current delay value.
---
Output: Whether the value cannot be saved.
*/
const invalid = computed(
  () => !Number.isInteger(item.value.delay) || item.value.delay < 1 || item.value.delay > 30_000
);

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
  item.value = { delay: 1 };
  blurred.value = false;
  showErrors.value = false;
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(element.value!, { backdrop: 'static' });
  element.value?.addEventListener('shown.bs.modal', () => element.value?.querySelector<HTMLElement>('input, select')?.focus(), { once: true });
  element.value?.addEventListener('hide.bs.modal', () => { closing.value = true; }, { once: true });
  element.value?.addEventListener('hidden.bs.modal', () => {
    if (saved) {
      emit('save', item.value);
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
          >{{ t('editor.waitForDelay') }}</h2>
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
            for="wait-delay"
          ><WaitDurationLabel
              :label="t('editor.delayMilliseconds')"
            /></label>
          <input
            v-model.number="item.delay"
            id="wait-delay"
            :class="['form-control', { 'is-invalid': (blurred || showErrors) && invalid }]"
            min="1"
            max="30000"
            required
            type="number"
            @blur="blurred = !closing"
          />
          <div
            v-if="(blurred || showErrors) && invalid"
            class="invalid-feedback d-block"
          >{{ t('editor.delayInvalid') }}</div>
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
