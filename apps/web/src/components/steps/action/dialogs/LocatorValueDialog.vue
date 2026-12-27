<script setup lang="ts">
import AcronymText from '../../../controls/AcronymText.vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { LocatorPreference } from '../../../../modules/preferences/locatorPreferenceService';
import VariableTokenCompletion from '../../../variables/controls/VariableTokenCompletion.vue';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

const props = defineProps<{ type: LocatorPreference; locator: unknown }>();
const emit = defineEmits<{ close: []; save: [locator: Record<string, string>] }>();
const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
const original = typeof props.locator === 'object' && props.locator !== null ? props.locator as Record<string, unknown> : {};
const value = ref(typeof original[props.type] === 'string' ? original[props.type] as string : '');
const name = ref(props.type === 'role' && typeof original.name === 'string' ? original.name : '');
const innerText = ref((props.type === 'css' || props.type === 'xpath') && typeof original[props.type] === 'string' && typeof original.innerText === 'string' ? original.innerText : '');
const valueBlurred = ref(false);
const innerTextBlurred = ref(false);
let modal: BootstrapModal | undefined;
let saved: Record<string, string> | undefined;

/*
Checks the local locator fields before allowing a save.
---
Inputs: The locator value and optional inner-text condition.
---
Output: Whether the locator can be saved.
*/
const valid = computed(
  () => value.value.trim() !== '' && (innerText.value === '' || innerText.value.trim() !== '')
);

/*
Closes the dialog after recording the valid locator.
---
Inputs: The selected type and local field values.
---
Output: A locator delivered after the dialog closes.
*/
function save(): void {
  if (!valid.value) return;
  saved = { [props.type]: value.value, ...(props.type === 'role' && name.value ? { name: name.value } : {}), ...((props.type === 'css' || props.type === 'xpath') && innerText.value ? { innerText: innerText.value } : {}) };
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('hidden.bs.modal', () => saved === undefined ? emit('close') : emit('save', saved), { once: true });
  modal.show();
});
onBeforeUnmount(() => modal?.dispose());
</script>

<template>
  <div
    ref="modalElement"
    class="modal fade"
    tabindex="-1"
    aria-labelledby="locator-value-heading"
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
            id="locator-value-heading"
            class="modal-title fs-5"
          >{{ t('editor.locator') }}</h2>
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
          <label
            class="form-label"
            for="locator-value"
          >{{ t(props.type === 'role' ? 'editor.role' : props.type === 'label' ? 'editor.label' : 'editor.selector') }}</label>
          <input
            v-model="value"
            id="locator-value"
            :class="['form-control', { 'is-invalid': valueBlurred && !value.trim() }]"
            @blur="valueBlurred = true"
          />
          <VariableTokenCompletion
            v-if="props.type !== 'role'"
            target-id="locator-value"
            exclude-protected
          />
          <div
            v-if="valueBlurred && !value.trim()"
            class="invalid-feedback d-block"
          >
            <AcronymText
              :text="t(props.type === 'role' ? 'editor.roleRequired' : props.type === 'label' ? 'editor.labelRequired' : props.type === 'css' ? 'editor.cssSelectorRequired' : 'editor.xpathSelectorRequired')"
            />
          </div>
          <template
            v-if="props.type === 'role'"
          >
            <label
              class="form-label mt-3"
              for="locator-name"
            >{{ t('editor.accessibleName') }}</label>
            <input
              v-model="name"
              id="locator-name"
              class="form-control"
            />
            <VariableTokenCompletion
              target-id="locator-name"
              exclude-protected
            />
          </template>
          <template
            v-if="props.type === 'css' || props.type === 'xpath'"
          >
            <label
              class="form-label mt-3"
              for="locator-inner-text"
            >{{ t('editor.innerText') }}</label>
            <input
              v-model="innerText"
              id="locator-inner-text"
              :class="['form-control', { 'is-invalid': innerTextBlurred && innerText !== '' && !innerText.trim() }]"
              @blur="innerTextBlurred = true"
            />
            <VariableTokenCompletion
              target-id="locator-inner-text"
              exclude-protected
            />
            <div
              v-if="innerTextBlurred && innerText !== '' && !innerText.trim()"
              class="invalid-feedback d-block"
            >{{ t('editor.innerTextInvalid') }}</div>
          </template>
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
            :disabled="!valid"
          >{{ t('editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
