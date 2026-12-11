<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import ClockTimeWaitDetails from '../details/ClockTimeWaitDetails.vue';
import { isValidClockTimeWait, type ClockTimeWaitDraft } from '../models/clockTimeWaitDraft';

const emit = defineEmits<{ close: []; save: [item: ClockTimeWaitDraft] }>();
const { t } = useTranslation();
const planTimeZone = inject<ComputedRef<unknown>>('stagehandPlanTimeZone', computed(() => undefined));
const item = ref<ClockTimeWaitDraft>({ waitUntil: '' });
const element = ref<HTMLElement>();
const validationRequested = ref(false);
const formVersion = ref(0);
let saved = false;
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Determines whether the new clock-time wait can be saved.
---
Inputs: The local draft and configured Plan time zone.
---
Output: Whether all required settings are valid.
*/
const valid = computed(
  () => isValidClockTimeWait(item.value, planTimeZone.value)
);

/*
Closes the dialog after validating its local draft.
---
Inputs: The current clock-time form.
---
Output: A pending save when valid, or validation feedback.
*/
function submit(): void {
  validationRequested.value = true;
  if (valid.value) {
    saved = true;
    modal?.hide();
  }
}

/*
Restores the default clock-time settings.
---
Inputs: A reset action.
---
Output: An empty time with local-zone and immediate defaults.
*/
function reset(): void {
  item.value = { waitUntil: '' };
  validationRequested.value = false;
  formVersion.value += 1;
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(element.value!, { backdrop: 'static' });
  element.value?.addEventListener('shown.bs.modal', () => element.value?.querySelector<HTMLElement>('input, select')?.focus(), { once: true });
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
    aria-labelledby="clock-wait-heading"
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
            id="clock-wait-heading"
            class="h5 modal-title"
          >{{ t('editor.waitForClockTime') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @click="modal?.hide()"
          ></button>
        </div>
        <div
          class="modal-body"
        >
          <ClockTimeWaitDetails
            :key="formVersion"
            :editing="true"
            id-prefix="new-clock-wait"
            :item="item"
            :validation-requested="validationRequested"
            @update="item = $event"
          />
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
            @click="modal?.hide()"
          >{{ t('editor.cancel') }}</button>
          <button
            class="btn btn-primary"
            type="submit"
            :disabled="!valid"
          >{{ t('editor.add') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
