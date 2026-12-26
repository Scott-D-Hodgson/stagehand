<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { LocatorPreference } from '../../../../modules/preferences/locatorPreferenceService';

interface BootstrapModal {
  dispose(): void;
  hide(): void;
  show(): void;
}

const emit = defineEmits<{ choose: [type: LocatorPreference]; close: [] }>();
const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
let modal: BootstrapModal | undefined;
let selected: LocatorPreference | undefined;

/*
Closes the chooser before opening the selected Step form.
---
Inputs: The locator type selected by the author.
---
Output: A pending selection delivered after the modal closes.
*/
function choose(type: LocatorPreference): void {
  selected = type;
  modal?.hide();
}

/*
Closes the chooser without creating a Step.
---
Inputs: A cancel or close interaction.
---
Output: A closed chooser without a selection.
*/
function cancel(): void {
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options?: { backdrop?: 'static' }) => BootstrapModal } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('shown.bs.modal', () => modalElement.value?.querySelector<HTMLButtonElement>('#step-choose-role')?.focus(), { once: true });
  modalElement.value?.addEventListener('hidden.bs.modal', () => {
    if (selected === undefined) emit('close');
    else emit('choose', selected);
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
    aria-labelledby="step-locator-chooser-heading"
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
            id="step-locator-chooser-heading"
            class="h5 modal-title"
          >{{ t('editor.locatorType') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @click="cancel"
          ></button>
        </div>
        <div
          class="modal-body d-grid gap-2"
        >
          <button
            v-for="type in (['role', 'label', 'css', 'xpath'] as const)"
            :id="`step-choose-${type}`"
            class="btn btn-outline-secondary"
            :key="type"
            type="button"
            @click="choose(type)"
          ><template
              v-if="type === 'css'"
            >{{ t('editor.cssSelector').split('CSS')[0] }}<abbr
                :title="t('editor.cssExpansion')"
              >CSS</abbr>{{ t('editor.cssSelector').split('CSS')[1] }}</template><template
              v-else
            >{{ t(type === 'role' ? 'editor.role' : type === 'label' ? 'editor.label' : 'editor.xpathSelector') }}</template></button>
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
