<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { RetryCheckpointStep } from '@stagehand/plan-schema';
import StepDescriptionInput from '../controls/StepDescriptionInput.vue';
import StepNameInput from '../controls/StepNameInput.vue';

const emit = defineEmits<{ close: []; save: [step: RetryCheckpointStep] }>();
const { t } = useTranslation();
const stepName = ref(t('editor.retryCheckpoint'));
const element = ref<HTMLElement>();
const description = ref('');
let modal: { dispose(): void; hide(): void; show(): void } | undefined;
let pendingStep: RetryCheckpointStep | undefined;

/*
Saves a retry checkpoint after validating its description.
---
Inputs: The local description.
---
Output: A checkpoint emitted after its dialog closes.
*/
function save(): void {
  if (!stepName.value.trim() || !description.value.trim()) {
    return;
  }
  pendingStep = { action: 'retryCheckpoint', name: stepName.value, description: description.value };
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(element.value!, { backdrop: 'static' });
  element.value?.addEventListener('shown.bs.modal', () => element.value?.querySelector<HTMLTextAreaElement>('#checkpoint-description')?.focus(), { once: true });
  element.value?.addEventListener('hidden.bs.modal', () => {
    if (pendingStep === undefined) {
      emit('close');
      return;
    }
    emit('save', pendingStep);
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
    aria-labelledby="checkpoint-heading"
    aria-hidden="true"
  >
    <div
      class="modal-dialog modal-dialog-centered"
    >
      <form
        class="modal-content"
        @submit.prevent="save"
      >
        <div
          class="modal-header"
        >
          <h2
            id="checkpoint-heading"
            class="modal-title h5"
          >{{ t('editor.retryCheckpoint') }}</h2>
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
          <StepNameInput
            v-model="stepName"
            id="checkpoint-step-name"
          />
          <StepDescriptionInput
            v-model="description"
            id="checkpoint-description"
          />
        </div>
        <div
          class="modal-footer"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="modal?.hide()"
          >{{ t('editor.cancel') }}</button>
          <button
            class="btn btn-primary"
            type="submit"
            :disabled="!stepName.trim() || !description.trim()"
          >{{ t('editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
