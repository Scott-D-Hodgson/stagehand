<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import LocatorFields from '../../../controls/LocatorFields.vue';
import type { AssertHtmlStep } from '@stagehand/plan-schema';
import type { AssertHtmlStepForm } from '../models/assertHtmlStepDraft';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

const props = defineProps<{
  draft: AssertHtmlStepForm;
  initialLocatorType: 'role' | 'css' | 'xpath' | 'label';
  initialInnerText: string;
  expectedValidationMessage?: string;
  expectedValidationVisible: boolean;
  roleValidationMessage?: string;
  roleValidationVisible: boolean;
}>();

const emit = defineEmits<{
  'blur:expected': [];
  'blur:role': [];
  close: [];
  reset: [];
  save: [step: AssertHtmlStep];
  validate: [];
  'update:expected': [expected: string];
  'update:name': [name: string];
  'update:role': [role: string];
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
Closes the Assert HTML dialog without saving its fields.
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
Reports an expected-HTML field blur while the dialog remains open.
---
Inputs: An expected-HTML input blur.
---
Output: Expected-text validation feedback.
*/
function reportExpectedBlur(): void {
  if (!closing) {
    emit('blur:expected');
  }
}

/*
Saves a valid Assert HTML step before closing the Bootstrap modal.
---
Inputs: An Assert HTML form submission.
---
Output: Validation feedback or a saved step followed by a hidden dialog.
*/
function save(): void {
  if (props.roleValidationMessage !== undefined || props.expectedValidationMessage !== undefined || ((locatorType.value === 'css' || locatorType.value === 'xpath') && innerText.value !== '' && innerText.value.trim() === '')) {
    emit('validate');
    innerTextBlurred.value = true;
    return;
  }
  const locator = locatorType.value === 'css' ? { css: props.draft.role, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'xpath' ? { xpath: props.draft.role, ...(innerText.value ? { innerText: innerText.value } : {}) } : locatorType.value === 'label' ? { label: props.draft.role } : props.draft.name.trim() ? { role: props.draft.role.trim(), name: props.draft.name.trim() } : { role: props.draft.role.trim() };
  const value = props.draft.expectedReference === undefined ? props.draft.expected : { var: props.draft.expectedReference };
  emit('save', { action: 'assertHtml', locator, expected: { default: value } });
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => {
    if (locatorFields.value) {
      locatorFields.value.focusRoleInput();
    } else {
      modalElement.value?.querySelector<HTMLElement>('#assert-html-locator-value')?.focus();
    }
  }, { once: true });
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
    aria-labelledby="assert-html-step-heading"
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
            id="assert-html-step-heading"
            class="h5 modal-title"
          >{{ t('editor.assertHtml') }}</h2>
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
            for="assert-html-locator-type"
          >{{ t('editor.locatorType') }}</label>
          <select
            v-model="locatorType"
            id="assert-html-locator-type"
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
            prefix="assert-html"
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
              for="assert-html-locator-value"
            >{{ t(locatorType === 'css' ? 'editor.cssSelector' : locatorType === 'xpath' ? 'editor.xpathSelector' : 'editor.label') }}</label>
            <input
              id="assert-html-locator-value"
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
              for="assert-html-locator-inner-text"
            >{{ t('editor.innerTextOptional') }}</label>
            <input
              v-model="innerText"
              id="assert-html-locator-inner-text"
              :class="['form-control', { 'is-invalid': innerTextBlurred && innerText !== '' && !innerText.trim() }]"
              @blur="innerTextBlurred = !closing"
            />
            <div
              v-if="innerTextBlurred && innerText !== '' && !innerText.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.innerTextInvalid') }}</div>
          </template>
          <label
            class="form-label mt-3"
            for="assert-html-expected"
          >{{ t('editor.expectedHtml') }}</label>
          <textarea
            id="assert-html-expected"
            :value="props.draft.expected"
            :placeholder="props.draft.expectedReference ? `${t('editor.variable')}: ${props.draft.expectedReference}` : undefined"
            class="form-control"
            :class="{ 'is-invalid': props.expectedValidationVisible && props.expectedValidationMessage !== undefined }"
            :required="!props.draft.expectedReference"
            rows="4"
            @blur="reportExpectedBlur"
            @input="emit('update:expected', ($event.target as HTMLTextAreaElement).value)"
          ></textarea>
          <div
            v-if="props.expectedValidationVisible && props.expectedValidationMessage"
            class="invalid-feedback d-block"
          >{{ props.expectedValidationMessage }}</div>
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
            :disabled="props.roleValidationMessage !== undefined || props.expectedValidationMessage !== undefined || ((locatorType === 'css' || locatorType === 'xpath') && innerText !== '' && !innerText.trim())"
          >{{ t('editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
