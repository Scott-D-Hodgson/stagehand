<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { SharedStepsReference } from '@stagehand/plan-schema';
import StepDescriptionInput from '../../steps/controls/StepDescriptionInput.vue';
import StepNameInput from '../../steps/controls/StepNameInput.vue';

const props = defineProps<{ groups: Record<string, unknown[]>; selected?: string; initialDescription?: string; initialName?: string }>();
const emit = defineEmits<{ close: []; save: [reference: SharedStepsReference] }>();
const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
const selected = ref(props.selected ?? '');
const stepName = ref(props.initialName ?? t('editor.sharedSteps'));
const description = ref(props.initialDescription ?? '');
const touched = ref(false);
let pendingId: string | undefined;
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Lists group names in a predictable order for selection.
---
Inputs: Shared-step groups in the current plan.
---
Output: Alphabetically ordered group identifiers.
*/
const ids = computed(
  () => Object.keys(props.groups).sort((left, right) => left.localeCompare(right))
);

/*
Checks that the selected group still exists in the plan.
---
Inputs: The selected identifier and current group collection.
---
Output: Whether the selection can be saved.
*/
const validSelection = computed(
  () => Object.hasOwn(props.groups, selected.value)
);

/*
Checks whether the complete shared-step reference can be saved.
---
Inputs: The selected group and its description.
---
Output: Whether the creation form is valid.
*/
const valid = computed(
  () => validSelection.value && stepName.value.trim() !== '' && description.value.trim() !== ''
);

/*
Records a valid selection and closes the dialog.
---
Inputs: The selected shared-step group.
---
Output: A save event after the modal has closed.
*/
function save(): void {
  touched.value = true;
  if (valid.value) {
    pendingId = selected.value;
    modal?.hide();
  }
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => modalElement.value?.querySelector<HTMLTextAreaElement>('#shared-reference-description')?.focus(), { once: true });
  modalElement.value?.addEventListener('hidden.bs.modal', () => {
    if (pendingId === undefined) {
      emit('close');
    } else {
      emit('save', { action: 'sharedSteps', id: pendingId, name: stepName.value, description: description.value });
    }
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
    aria-labelledby="shared-reference-heading"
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
            id="shared-reference-heading"
            class="modal-title h5"
          >{{ t('editor.sharedSteps') }}</h2>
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
            id="shared-reference-step-name"
          />
          <StepDescriptionInput
            v-model="description"
            id="shared-reference-description"
          />
          <label
            class="form-label"
            for="shared-reference-id"
          >{{ t('editor.sharedStepsGroup') }}</label>
          <select
            id="shared-reference-id"
            v-model="selected"
            class="form-select"
            :class="{ 'is-invalid': touched && !validSelection }"
            :aria-invalid="touched && !validSelection"
            :aria-describedby="touched && !validSelection ? 'shared-reference-error' : undefined"
            @blur="touched = true"
          >
            <option
              value=""
            >{{ t('editor.selectSharedSteps') }}</option>
            <option
              v-for="id in ids"
              :key="id"
              :value="id"
            >{{ id }}</option>
          </select>
          <div
            v-if="touched && !validSelection"
            id="shared-reference-error"
            class="invalid-feedback"
          >{{ t('editor.sharedReferenceRequired') }}</div>
          <p
            v-if="ids.length === 0"
            class="form-text"
          >{{ t('editor.noSharedGroupsAvailable') }}</p>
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
