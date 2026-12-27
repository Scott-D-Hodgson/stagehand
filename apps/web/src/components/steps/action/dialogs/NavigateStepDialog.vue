<script setup lang="ts">
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import StepDescriptionInput from '../../controls/StepDescriptionInput.vue';
import StepNameInput from '../../controls/StepNameInput.vue';
import type { NavigateStep, ValidationIssue } from '@stagehand/plan-schema';
import type { NavigateStepForm } from '../models/navigateStepDraft';
import { splitNavigateAddress } from '../models/navigateAddress';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

const props = defineProps<{
  initialDescription?: string;
  initialName?: string;
  draft: NavigateStepForm;
  validationIssues: ValidationIssue[];
  validationVisible: boolean;
}>();

const emit = defineEmits<{
  blur: [];
  close: [];
  reset: [];
  save: [step: NavigateStep];
  'update:url': [url: string];
  'update:protocol': [protocol: 'http://' | 'https://'];
}>();

const { t } = useTranslation();
const stepName = ref(props.initialName ?? t('editor.navigate'));
const nameField = ref<InstanceType<typeof StepNameInput>>();
const description = ref(props.initialDescription ?? '');
const descriptionField = ref<InstanceType<typeof StepDescriptionInput>>();
const modalElement = ref<HTMLElement>();
let modal: BootstrapModal | undefined;
let closing = false;

/*
Closes the Navigate-step dialog without saving its fields.
---
Inputs: A close or cancel interaction.
---
Output: A hidden dialog and close event.
*/
function cancel(): void {
  closing = true;
  modal?.hide();
}

/*
Marks the dialog as closing before a button press blurs the URL field.
---
Inputs: A close-button mouse-down interaction.
---
Output: Suppressed close-induced URL validation.
*/
function prepareToClose(): void {
  closing = true;
}

/*
Reports a URL-field blur unless the dialog is currently closing.
---
Inputs: A URL input blur.
---
Output: Validation feedback only while the dialog remains open.
*/
function reportUrlBlur(): void {
  if (!closing) {
    emit('blur');
  }
}

/*
Separates an entered HTTP protocol from the Navigate address.
---
Inputs: A URL field input event.
---
Output: Updated protocol and address without duplicating the protocol.
*/
function updateUrl(event: Event): void {
  const input = event.target as HTMLInputElement;
  const result = splitNavigateAddress(input.value);
  if (result.protocol !== undefined) {
    input.value = result.address;
    emit('update:protocol', result.protocol);
  }
  emit('update:url', result.address);
}

/*
Resets the Step creation form.
---
Inputs: A reset request.
---
Output: Default values and hidden validation feedback.
*/
function resetForm(): void {
  stepName.value = t('editor.navigate');
  nameField.value?.resetValidation();
  description.value = '';
  descriptionField.value?.resetValidation();
  emit('reset');
}

/*
Saves the current Step after validating its form.
---
Inputs: The local description and action-specific form values.
---
Output: A validated Step and a closed dialog.
*/
function save(): void {
  if (!stepName.value.trim() || !description.value.trim()) {
    return;
  }
  if (props.validationIssues.length > 0) {
    emit('blur');
    return;
  }
  emit('save', { action: 'navigate', name: stepName.value, description: description.value, protocol: props.draft.protocol, url: props.draft.url });
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => modalElement.value?.querySelector<HTMLTextAreaElement>('#navigate-description')?.focus(), { once: true });
  modalElement.value?.addEventListener('hide.bs.modal', () => { closing = true; }, { once: true });
  modalElement.value?.addEventListener('hidden.bs.modal', () => emit('close'), { once: true });
  modal.show();
});
onBeforeUnmount(() => modal?.dispose());
</script>

<template>
  <div
    ref="modalElement"
    class="modal fade"
    tabindex="-1"
    aria-labelledby="navigate-step-heading"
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
            id="navigate-step-heading"
            class="h5 modal-title"
          >{{ t('editor.navigate') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @mousedown="prepareToClose"
            @click.prevent="cancel"
          ></button>
        </div>
        <div
          class="modal-body"
        >
          <StepNameInput
            v-model="stepName"
            id="navigate-step-name"
            ref="nameField"
          />
          <StepDescriptionInput
            v-model="description"
            ref="descriptionField"
            id="navigate-description"
          />
          <label
            class="form-label"
            for="navigate-protocol"
          >{{ t('editor.protocol') }}</label>
          <select
            id="navigate-protocol"
            class="form-select mb-3"
            :value="props.draft.protocol"
            @change="emit('update:protocol', ($event.target as HTMLSelectElement).value as 'http://' | 'https://')"
          >
            <option value="https://">https://</option>
            <option value="http://">http://</option>
          </select>
          <label
            class="form-label"
            for="navigate-url"
          ><abbr
            :title="t('editor.urlExpansion')"
          >{{ t('editor.urlLabel') }}</abbr></label>
          <input
            id="navigate-url"
            :value="props.draft.url"
            placeholder="example.com"
            class="form-control"
            :class="{ 'is-invalid': props.validationVisible && props.validationIssues.length > 0 }"
            required
            @blur="reportUrlBlur"
            @input="updateUrl"
          />
          <VariableTokenCompletion
            target-id="navigate-url"
            exclude-protected
          />
          <div
            v-if="props.validationVisible && props.validationIssues.length > 0"
            class="invalid-feedback d-block"
          >
            {{ t('editor.navigateUrlInvalid') }}
          </div>
        </div>
        <div
          class="modal-footer"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="resetForm"
          >{{ t('editor.reset') }}</button>
          <button
            class="btn btn-outline-secondary"
            type="button"
            @mousedown="prepareToClose"
            @click.prevent="cancel"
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
