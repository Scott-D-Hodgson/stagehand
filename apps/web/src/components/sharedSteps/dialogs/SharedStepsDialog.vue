<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';

const props = defineProps<{ existingIds: string[]; initialId?: string }>();
const emit = defineEmits<{ close: []; create: [id: string] }>();
const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
const input = ref<HTMLInputElement>();
const id = ref(props.initialId ?? '');
const touched = ref(false);
let pendingId: string | undefined;
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Checks whether the entered group identifier is usable.
---
Inputs: The entered identifier and existing group identifiers.
---
Output: Whether a group can be created.
*/
const valid = computed(
  () => id.value.trim().length > 0 && (id.value.trim() === props.initialId || !props.existingIds.includes(id.value.trim()))
);

/*
Closes the dialog after accepting a valid group identifier.
---
Inputs: The group identifier entered by the author.
---
Output: A pending creation request after the modal closes.
*/
function create(): void {
  touched.value = true;
  if (valid.value) {
    pendingId = id.value.trim();
    modal?.hide();
  }
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => input.value?.focus(), { once: true });
  modalElement.value?.addEventListener('hidden.bs.modal', () => {
    if (pendingId === undefined) {
      emit('close');
    } else {
      emit('create', pendingId);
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
    aria-labelledby="shared-steps-dialog-heading"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <form
        class="modal-content"
        @submit.prevent="create"
      >
        <div class="modal-header">
          <h2
            id="shared-steps-dialog-heading"
            class="modal-title h5"
          >{{ t('editor.sharedStepsGroup') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @click="modal?.hide()"
          ></button>
        </div>
        <div class="modal-body">
          <label
            class="form-label"
            for="shared-steps-id"
          >{{ t('editor.name') }}</label>
          <input
            id="shared-steps-id"
            ref="input"
            v-model="id"
            class="form-control"
            :class="{ 'is-invalid': touched && !valid }"
            :aria-invalid="touched && !valid"
            :aria-describedby="touched && !valid ? 'shared-steps-id-error' : undefined"
            @blur="touched = true"
          />
          <div
            v-if="touched && !valid"
            id="shared-steps-id-error"
            class="invalid-feedback"
          >{{ t(id.trim() ? 'editor.sharedStepsDuplicate' : 'editor.sharedStepsRequired') }}</div>
        </div>
        <div class="modal-footer">
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="modal?.hide()"
          >{{ t('editor.cancel') }}</button>
          <button
            class="btn btn-primary"
            type="submit"
            :disabled="!valid || (props.initialId !== undefined && id.trim() === props.initialId)"
          >{{ t(props.initialId === undefined ? 'editor.create' : 'editor.save') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
