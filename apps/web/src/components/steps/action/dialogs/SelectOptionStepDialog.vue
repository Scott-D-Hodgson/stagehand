<script setup lang="ts">
import AcronymText from '../../../controls/AcronymText.vue';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import StepDescriptionInput from '../../controls/StepDescriptionInput.vue';
import StepNameInput from '../../controls/StepNameInput.vue';
import LocatorFields from '../../../controls/LocatorFields.vue';
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';
import type { SelectOptionStep } from '@stagehand/plan-schema';
import type { SelectOptionStepForm } from '../models/selectOptionStepDraft';
import { saveLocatorPreference, type LocatorPreference } from '../../../../modules/preferences/locatorPreferenceService';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

type SelectionMode = 'label' | 'value';

const props = defineProps<{
  initialDescription?: string;
  initialName?: string;
  draft: SelectOptionStepForm;
  initialLocatorType: 'role' | 'css' | 'xpath' | 'label';
  lockLocatorType?: boolean;
  initialInnerText: string;
  rememberChoice: boolean;
  roleValidationMessage?: string;
  roleValidationVisible: boolean;
  selectionValidationMessage?: string;
  selectionValidationVisible: boolean;
}>();

const emit = defineEmits<{
  'blur:role': [];
  'blur:selection': [];
  close: [];
  reset: [];
  save: [step: SelectOptionStep];
  validate: [];
  'update:name': [name: string];
  'update:role': [role: string];
  'update:selection': [selection: string];
  'update:selection-mode': [mode: SelectionMode];
}>();

const { t } = useTranslation();
const stepName = ref(props.initialName ?? t('editor.selectOption'));
const nameField = ref<InstanceType<typeof StepNameInput>>();
const description = ref(props.initialDescription ?? '');
const descriptionField = ref<InstanceType<typeof StepDescriptionInput>>();
const modalElement = ref<HTMLElement>();
const locatorType = ref<'role' | 'css' | 'xpath' | 'label'>(props.initialLocatorType);
const innerText = ref(props.initialInnerText);
const innerTextBlurred = ref(false);
let modal: BootstrapModal | undefined;
let closing = false;

/*
Selects a locator type for the local Select option form.
---
Inputs: The selected locator type.
---
Output: Cleared locator fields and a remembered choice for new Steps.
*/
function chooseLocatorType(type: LocatorPreference): void {
  if (locatorType.value === type) {
    return;
  }
  locatorType.value = type;
  innerText.value = '';
  innerTextBlurred.value = false;
  emit('update:role', '');
  emit('update:name', '');
  if (props.rememberChoice) {
    saveLocatorPreference(type);
  }
}

/*
Closes the Select option dialog without saving its fields.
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
Reports a selection-field blur while the dialog remains open.
---
Inputs: A Value or Label input blur.
---
Output: Selection validation feedback.
*/
function reportSelectionBlur(): void {
  if (!closing) {
    emit('blur:selection');
  }
}

/*
Resets the Step creation form.
---
Inputs: A reset request.
---
Output: Default values and hidden validation feedback.
*/
function resetForm(): void {
  stepName.value = t('editor.selectOption');
  nameField.value?.resetValidation();
  description.value = '';
  descriptionField.value?.resetValidation();
  locatorType.value = props.lockLocatorType ? props.initialLocatorType : 'role';
  innerText.value = '';
  innerTextBlurred.value = false;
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
  if (props.roleValidationMessage !== undefined || props.selectionValidationMessage !== undefined || ((locatorType.value === 'css' || locatorType.value === 'xpath') && innerText.value !== '' && innerText.value.trim() === '')) {
    emit('validate');
    innerTextBlurred.value = true;
    return;
  }
  const locator = locatorType.value === 'css' ? { css: props.draft.role, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'xpath' ? { xpath: props.draft.role, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'label' ? { label: props.draft.role } : props.draft.name.trim() ? { role: props.draft.role.trim(), name: props.draft.name.trim() } : { role: props.draft.role.trim() };
  const selection = props.draft.selection;
  const step: SelectOptionStep = props.draft.selectionMode === 'value'
    ? { action: 'selectOption', name: stepName.value, description: description.value, locator, value: selection }
    : { action: 'selectOption', name: stepName.value, description: description.value, locator, label: selection };
  emit('save', step);
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => modalElement.value?.querySelector<HTMLTextAreaElement>('#select-option-description')?.focus(), { once: true });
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
    aria-labelledby="select-option-step-heading"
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
            id="select-option-step-heading"
            class="h5 modal-title"
          >{{ t('editor.selectOption') }}</h2>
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
            id="selectOption-step-name"
            ref="nameField"
          />
          <StepDescriptionInput
            v-model="description"
            ref="descriptionField"
            id="select-option-description"
          />
          <fieldset
            v-if="!props.lockLocatorType"
          >
            <legend
              class="form-label fs-6"
            >{{ t('editor.locatorType') }}</legend>
            <div
              class="btn-group flex-wrap mb-3"
            >
              <template
                v-for="type in (['role', 'label', 'css', 'xpath'] as const)"
                :key="type"
              >
                <input
                  :id="`select-option-locator-choice-${type}`"
                  class="btn-check"
                  type="radio"
                  name="select-option-locator-choice"
                  :checked="locatorType === type"
                  @change="chooseLocatorType(type)"
                />
                <label
                  class="btn btn-outline-secondary"
                  :for="`select-option-locator-choice-${type}`"
                >
                  <AcronymText
                    :text="t(type === 'role' ? 'editor.role' : type === 'label' ? 'editor.label' : type === 'css' ? 'editor.cssSelector' : 'editor.xpathSelector')"
                  />
                </label>
              </template>
            </div>
          </fieldset>
          <LocatorFields
            v-if="locatorType === 'role'"
            :name="props.draft.name"
            prefix="select-option"
            :role="props.draft.role"
            :validation-message="props.roleValidationMessage"
            :validation-visible="props.roleValidationVisible"
            @blur="reportRoleBlur"
            @update:name="emit('update:name', $event)"
            @update:role="emit('update:role', $event)"
          />
          <template
            v-else
          >
            <label
              class="form-label"
              for="select-option-locator-value"
            >
              <AcronymText
                :text="t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label')"
              />
            </label>
            <input
              id="select-option-locator-value"
              class="form-control"
              :class="{ 'is-invalid': props.roleValidationVisible && props.roleValidationMessage !== undefined }"
              :value="props.draft.role"
              @blur="reportRoleBlur"
              @input="emit('update:role', ($event.target as HTMLInputElement).value)"
            />
            <VariableTokenCompletion
              target-id="select-option-locator-value"
              exclude-protected
            />
            <div
              v-if="props.roleValidationVisible && props.roleValidationMessage"
              class="invalid-feedback d-block"
            >
              <AcronymText
                :text="t(locatorType === 'css' ? 'editor.cssSelectorRequired' : locatorType === 'xpath' ? 'editor.xpathSelectorRequired' : 'editor.labelRequired')"
              />
            </div>
          </template>
          <template
            v-if="locatorType === 'css' || locatorType === 'xpath'"
          >
            <label
              class="form-label mt-3"
              for="select-option-locator-inner-text"
            >{{ t('editor.innerTextOptional') }}</label>
            <input
              v-model="innerText"
              id="select-option-locator-inner-text"
              :class="['form-control', { 'is-invalid': innerTextBlurred && innerText !== '' && !innerText.trim() }]"
              @blur="innerTextBlurred = !closing"
            />
            <VariableTokenCompletion
              target-id="select-option-locator-inner-text"
              exclude-protected
            />
            <div
              v-if="innerTextBlurred && innerText !== '' && !innerText.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.innerTextInvalid') }}</div>
          </template>
          <fieldset
            class="mt-3"
          >
            <legend
              class="fs-6"
            >{{ t('editor.selectOptionBy') }}</legend>
            <div
              class="form-check"
            >
              <input
                id="select-option-by-value"
                class="form-check-input"
                type="radio"
                name="select-option-mode"
                :checked="props.draft.selectionMode === 'value'"
                @change="emit('update:selection-mode', 'value')"
              />
              <label
                class="form-check-label"
                for="select-option-by-value"
              >{{ t('editor.byValue') }}</label>
            </div>
            <div
              class="form-check"
            >
              <input
                id="select-option-by-label"
                class="form-check-input"
                type="radio"
                name="select-option-mode"
                :checked="props.draft.selectionMode === 'label'"
                @change="emit('update:selection-mode', 'label')"
              />
              <label
                class="form-check-label"
                for="select-option-by-label"
              >{{ t('editor.byLabel') }}</label>
            </div>
          </fieldset>
          <label
            class="form-label mt-3"
            for="select-option-selection"
          >{{ props.draft.selectionMode === 'value' ? t('editor.value') : t('editor.label') }}</label>
          <input
            id="select-option-selection"
            :value="props.draft.selection"
            class="form-control"
            :class="{ 'is-invalid': props.selectionValidationVisible && props.selectionValidationMessage !== undefined }"

            required
            @blur="reportSelectionBlur"
            @input="emit('update:selection', ($event.target as HTMLInputElement).value)"
          />
          <VariableTokenCompletion
            target-id="select-option-selection"
          />
          <div
            v-if="props.selectionValidationVisible && props.selectionValidationMessage"
            class="invalid-feedback d-block"
          >{{ props.selectionValidationMessage }}</div>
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
            :disabled="!stepName.trim() || !description.trim() || props.roleValidationMessage !== undefined || props.selectionValidationMessage !== undefined || ((locatorType === 'css' || locatorType === 'xpath') && innerText !== '' && !innerText.trim())"
          >{{ t('editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
