<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import LocatorFields from '../../../controls/LocatorFields.vue';
import type { SelectOptionStep } from '@stagehand/plan-schema';
import type { SelectOptionStepForm } from '../models/selectOptionStepDraft';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

type SelectionMode = 'label' | 'value';

const props = defineProps<{
  draft: SelectOptionStepForm;
  initialLocatorType: 'role' | 'css' | 'xpath' | 'label';
  initialInnerText: string;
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
const modalElement = ref<HTMLElement>();
const locatorFields = ref<InstanceType<typeof LocatorFields>>();
const locatorType = ref<'role' | 'css' | 'xpath' | 'label'>(props.initialLocatorType);
const innerText = ref(props.initialInnerText);
const innerTextBlurred = ref(false);
let modal: BootstrapModal | undefined;
let closing = false;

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
Saves a valid Select option step before closing the Bootstrap modal.
---
Inputs: A Select option form submission.
---
Output: Validation feedback or a saved step followed by a hidden dialog.
*/
function save(): void {
  if (props.roleValidationMessage !== undefined || props.selectionValidationMessage !== undefined || ((locatorType.value === 'css' || locatorType.value === 'xpath') && innerText.value !== '' && innerText.value.trim() === '')) {
    emit('validate');
    innerTextBlurred.value = true;
    return;
  }
  const locator = locatorType.value === 'css' ? { css: props.draft.role, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'xpath' ? { xpath: props.draft.role, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'label' ? { label: props.draft.role } : props.draft.name.trim() ? { role: props.draft.role.trim(), name: props.draft.name.trim() } : { role: props.draft.role.trim() };
  const selection = props.draft.selectionReference === undefined ? props.draft.selection : { var: props.draft.selectionReference };
  const step: SelectOptionStep = props.draft.selectionMode === 'value'
    ? { action: 'selectOption', locator, value: selection }
    : { action: 'selectOption', locator, label: selection };
  emit('save', step);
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
          <label
            class="form-label"
            for="select-option-locator-type"
          >{{ t('editor.locatorType') }}</label>
          <select
            v-model="locatorType"
            id="select-option-locator-type"
            class="form-select mb-3"
            @change="emit('update:role', ''); emit('update:name', '')"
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
          <LocatorFields
            v-if="locatorType === 'role'"
            ref="locatorFields"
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
            >{{ t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label') }}</label>
            <input
              id="select-option-locator-value"
              class="form-control"
              :class="{ 'is-invalid': props.roleValidationVisible && props.roleValidationMessage !== undefined }"
              :value="props.draft.role"
              @blur="reportRoleBlur"
              @input="emit('update:role', ($event.target as HTMLInputElement).value)"
            />
            <div
              v-if="props.roleValidationVisible && props.roleValidationMessage"
              class="invalid-feedback d-block"
            >{{ t(locatorType === 'css' ? 'editor.cssSelectorRequired' : locatorType === 'xpath' ? 'editor.xpathSelectorRequired' : 'editor.labelRequired') }}</div>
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
            :placeholder="props.draft.selectionReference ? `${t('editor.variable')}: ${props.draft.selectionReference}` : undefined"
            class="form-control"
            :class="{ 'is-invalid': props.selectionValidationVisible && props.selectionValidationMessage !== undefined }"
            :required="!props.draft.selectionReference"
            @blur="reportSelectionBlur"
            @input="emit('update:selection', ($event.target as HTMLInputElement).value)"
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
            @click="locatorType = 'role'; innerText = ''; innerTextBlurred = false; emit('reset')"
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
            :disabled="props.roleValidationMessage !== undefined || props.selectionValidationMessage !== undefined || ((locatorType === 'css' || locatorType === 'xpath') && innerText !== '' && !innerText.trim())"
          >{{ t('editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
