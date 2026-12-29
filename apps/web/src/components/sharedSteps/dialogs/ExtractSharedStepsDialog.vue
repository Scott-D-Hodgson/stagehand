<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';

const props = defineProps<{ existingIds: string[]; steps: { number: number; name: string }[] }>();
const emit = defineEmits<{ close: []; create: [values: { id: string; description: string; referenceName: string; referenceDescription: string }] }>();
const { t } = useTranslation();
const element = ref<HTMLElement>();
const idInput = ref<HTMLInputElement>();
const id = ref('');
const description = ref('');
const referenceName = ref('');
const referenceDescription = ref('');
const touched = ref<Record<string, boolean>>({});
let accepted = false;
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Determines whether all group and reference fields are valid.
---
Inputs: The entered values and existing group identifiers.
---
Output: Whether extraction can be confirmed.
*/
const valid = computed(
  () => Boolean(id.value.trim() && !props.existingIds.includes(id.value.trim()) && description.value.trim() && referenceName.value.trim() && referenceDescription.value.trim())
);

/*
Accepts the extraction form and closes its dialog.
---
Inputs: The validated group and reference fields.
---
Output: A pending creation event after the dialog closes.
*/
function create(): void {
  if (!valid.value) return;
  accepted = true;
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(element.value!, { backdrop: 'static' });
  element.value?.addEventListener('shown.bs.modal', () => idInput.value?.focus(), { once: true });
  element.value?.addEventListener('hidden.bs.modal', () => {
    if (accepted) emit('create', { id: id.value, description: description.value, referenceName: referenceName.value, referenceDescription: referenceDescription.value });
    else emit('close');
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
    aria-labelledby="extract-shared-heading"
    aria-hidden="true"
  >
    <div
      class="modal-dialog modal-dialog-centered"
    >
      <form
        class="modal-content"
        @submit.prevent="create"
      >
        <div
          class="modal-header"
        >
          <h2
            id="extract-shared-heading"
            class="modal-title h5"
          >{{ t('editor.extractSharedSteps') }}</h2>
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
          <p>{{ t('editor.extractSelectedSteps') }}</p>
          <ul>
            <li
              v-for="step in props.steps"
              :key="step.number"
            >{{ step.number }}. {{ step.name }}</li>
          </ul>
          <label
            class="form-label"
            for="extract-group-id"
          >{{ t('editor.sharedGroupId') }}</label>
          <input
            v-model="id"
            id="extract-group-id"
            ref="idInput"
            :class="['form-control', { 'is-invalid': touched.id && (!id.trim() || existingIds.includes(id.trim())) }]"
            :aria-invalid="Boolean(touched.id && (!id.trim() || existingIds.includes(id.trim())))"
            :aria-describedby="touched.id && (!id.trim() || existingIds.includes(id.trim())) ? 'extract-group-id-error' : undefined"
            required
            @blur="touched.id = true"
          />
          <div
            v-if="touched.id && (!id.trim() || existingIds.includes(id.trim()))"
            id="extract-group-id-error"
            class="invalid-feedback d-block"
          >{{ t(id.trim() ? 'editor.sharedStepsDuplicate' : 'editor.sharedStepsRequired') }}</div>
          <label
            class="form-label mt-3"
            for="extract-group-description"
          >{{ t('editor.extractGroupDescription') }}</label>
          <textarea
            v-model="description"
            id="extract-group-description"
            :class="['form-control', { 'is-invalid': touched.description && !description.trim() }]"
            :aria-invalid="Boolean(touched.description && !description.trim())"
            :aria-describedby="touched.description && !description.trim() ? 'extract-group-description-error' : undefined"
            required
            @blur="touched.description = true"
          ></textarea>
          <div
            v-if="touched.description && !description.trim()"
            id="extract-group-description-error"
            class="invalid-feedback d-block"
          >{{ t('editor.descriptionRequired') }}</div>
          <label
            class="form-label mt-3"
            for="extract-reference-name"
          >{{ t('editor.extractReferenceName') }}</label>
          <input
            v-model="referenceName"
            id="extract-reference-name"
            :class="['form-control', { 'is-invalid': touched.referenceName && !referenceName.trim() }]"
            :aria-invalid="Boolean(touched.referenceName && !referenceName.trim())"
            :aria-describedby="touched.referenceName && !referenceName.trim() ? 'extract-reference-name-error' : undefined"
            required
            @blur="touched.referenceName = true"
          />
          <div
            v-if="touched.referenceName && !referenceName.trim()"
            id="extract-reference-name-error"
            class="invalid-feedback d-block"
          >{{ t('editor.extractNameRequired') }}</div>
          <label
            class="form-label mt-3"
            for="extract-reference-description"
          >{{ t('editor.extractReferenceDescription') }}</label>
          <textarea
            v-model="referenceDescription"
            id="extract-reference-description"
            :class="['form-control', { 'is-invalid': touched.referenceDescription && !referenceDescription.trim() }]"
            :aria-invalid="Boolean(touched.referenceDescription && !referenceDescription.trim())"
            :aria-describedby="touched.referenceDescription && !referenceDescription.trim() ? 'extract-reference-description-error' : undefined"
            required
            @blur="touched.referenceDescription = true"
          ></textarea>
          <div
            v-if="touched.referenceDescription && !referenceDescription.trim()"
            id="extract-reference-description-error"
            class="invalid-feedback d-block"
          >{{ t('editor.descriptionRequired') }}</div>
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
          >{{ t('editor.create') }}</button>
        </div>
      </form>
    </div>
  </div>
</template>
