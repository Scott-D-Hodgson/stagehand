<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import LocatorFields from '../../../controls/LocatorFields.vue';
import type { TypeStep } from '@stagehand/plan-schema';
import type { TypeStepForm } from '../models/typeStepDraft';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

const props = defineProps<{
  draft: TypeStepForm;
  roleValidationMessage?: string;
  roleValidationVisible: boolean;
  textValidationMessage?: string;
  textValidationVisible: boolean;
}>();

const emit = defineEmits<{
  'blur:role': [];
  'blur:text': [];
  close: [];
  reset: [];
  save: [step: TypeStep];
  validate: [];
  'update:name': [name: string];
  'update:role': [role: string];
  'update:text': [text: string];
}>();

const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
const locatorFields = ref<InstanceType<typeof LocatorFields>>();
let modal: BootstrapModal | undefined;
let closing = false;

/*
Closes the Type-step dialog without saving its fields.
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
Marks the dialog as closing before a button press blurs an input.
---
Inputs: A close-button mouse-down interaction.
---
Output: Suppressed close-induced validation.
*/
function prepareToClose(): void {
  closing = true;
}

/*
Reports a Role-field blur while the dialog remains open.
---
Inputs: A Role input blur.
---
Output: Role validation feedback.
*/
function reportRoleBlur(): void {
  if (!closing) {
    emit('blur:role');
  }
}

/*
Reports a Text-field blur while the dialog remains open.
---
Inputs: A Text input blur.
---
Output: Text validation feedback.
*/
function reportTextBlur(): void {
  if (!closing) {
    emit('blur:text');
  }
}

/*
Saves a valid Type step before closing the Bootstrap modal.
---
Inputs: A Type-step form submission.
---
Output: Validation feedback or a saved step followed by a hidden dialog.
*/
function save(): void {
  if (props.roleValidationMessage !== undefined || props.textValidationMessage !== undefined) {
    emit('validate');
    return;
  }
  const locator = props.draft.name.trim() ? { role: props.draft.role.trim(), name: props.draft.name.trim() } : { role: props.draft.role.trim() };
  emit('save', { action: 'type', locator, text: props.draft.textReference === undefined ? props.draft.text : { var: props.draft.textReference } });
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => locatorFields.value?.focusRoleInput(), { once: true });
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
    aria-labelledby="type-step-heading"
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
            id="type-step-heading"
            class="h5 modal-title"
          >{{ t('editor.type') }}</h2>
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
          <LocatorFields
            ref="locatorFields"
            :name="props.draft.name"
            prefix="type"
            :role="props.draft.role"
            :validation-message="props.roleValidationMessage"
            :validation-visible="props.roleValidationVisible"
            @blur="reportRoleBlur"
            @update:name="emit('update:name', $event)"
            @update:role="emit('update:role', $event)"
          />
          <label
            class="form-label mt-3"
            for="type-text"
          >{{ t('editor.text') }}</label>
          <input
            id="type-text"
            :value="props.draft.text"
            :placeholder="props.draft.textReference ? `${t('editor.variable')}: ${props.draft.textReference}` : undefined"
            class="form-control"
            :class="{ 'is-invalid': props.textValidationVisible && props.textValidationMessage !== undefined }"
            :required="!props.draft.textReference"
            @blur="reportTextBlur"
            @input="emit('update:text', ($event.target as HTMLInputElement).value)"
          />
          <div
            v-if="props.textValidationVisible && props.textValidationMessage"
            class="invalid-feedback d-block"
          >{{ props.textValidationMessage }}</div>
        </div>
        <div
          class="modal-footer"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="emit('reset')"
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
          >{{ t('editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
