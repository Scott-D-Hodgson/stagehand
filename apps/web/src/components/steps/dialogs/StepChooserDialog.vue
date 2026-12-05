<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

const props = defineProps<{ allowCheckpoint?: boolean; allowSharedSteps?: boolean }>();
type StepChoice = 'assertHtml' | 'assertText' | 'assertValue' | 'click' | 'fill' | 'navigate' | 'retryCheckpoint' | 'selectOption' | 'sharedSteps' | 'type';

const emit = defineEmits<{
  choose: [action: StepChoice];
  close: [];
}>();

const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
const navigateButton = ref<HTMLButtonElement>();
let modal: BootstrapModal | undefined;
let selectedAction: StepChoice | undefined;

/*
Closes the chooser after recording the selected step action.
---
Inputs: The selected action type.
---
Output: A hidden chooser followed by a selection event.
*/
function choose(action: StepChoice): void {
  selectedAction = action;
  modal?.hide();
}

/*
Closes the chooser without selecting a step action.
---
Inputs: A close or cancel interaction.
---
Output: A hidden chooser and close event.
*/
function cancel(): void {
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => navigateButton.value?.focus(), { once: true });
  modalElement.value?.addEventListener('hidden.bs.modal', () => {
    if (selectedAction === undefined) {
      emit('close');
      return;
    }
    emit('choose', selectedAction);
  }, { once: true });
  modal.show();
});
onBeforeUnmount(() => modal?.dispose());
</script>

<template>
  <div
    ref="modalElement"
    class="modal fade"
    tabindex="-1"
    aria-labelledby="step-chooser-heading"
    aria-hidden="true"
  >
    <div
      class="modal-dialog modal-dialog-centered"
    >
      <div
        class="modal-content"
      >
        <div
          class="modal-header"
        >
          <h2
            id="step-chooser-heading"
            class="h5 modal-title"
          >{{ t('editor.addStep') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @click="cancel"
          ></button>
        </div>
        <div
          class="modal-body"
        >
          <div
            class="d-grid gap-2"
          >
            <button
              ref="navigateButton"
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('navigate')"
            >{{ t('editor.navigate') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('click')"
            >{{ t('editor.click') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('type')"
            >{{ t('editor.type') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('fill')"
            >{{ t('editor.fill') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('selectOption')"
            >{{ t('editor.selectOption') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('assertText')"
            >{{ t('editor.assertText') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('assertHtml')"
            >{{ t('editor.assertHtml') }}</button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('assertValue')"
            >{{ t('editor.assertValue') }}</button>
            <button
              v-if="props.allowCheckpoint"
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('retryCheckpoint')"
            >{{ t('editor.retryCheckpoint') }}</button>
            <button
              v-if="props.allowSharedSteps"
              class="btn btn-outline-secondary"
              type="button"
              @click="choose('sharedSteps')"
            >{{ t('editor.sharedSteps') }}</button>
          </div>
        </div>
        <div
          class="modal-footer"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="cancel"
          >{{ t('editor.cancel') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
