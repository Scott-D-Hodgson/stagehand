<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import { editorFeatures, setEditorFeature, type EditorFeature } from '../../modules/preferences/featurePreferenceService';

const emit = defineEmits<{ close: [] }>();
const props = defineProps<{ features?: EditorFeature[]; showReasons?: boolean }>();
const { t } = useTranslation();
const modalElement = ref<HTMLElement>();
const features: EditorFeature[] = props.features === undefined ? ['locale', 'variables', 'browser', 'overrides', 'accessibility', 'sharedSteps', 'notifications'] : [...props.features];
const pendingFeatures = ref({ ...editorFeatures.value });
let modal: { dispose(): void; hide(): void; show(): void } | undefined;

/*
Closes the feature settings dialog.
---
Inputs: A close-button interaction.
---
Output: The Bootstrap modal begins closing.
*/
function close(): void {
  modal?.hide();
}

onMounted(() => {
  modal = new (window as unknown as Window & { bootstrap: { Modal: new (element: HTMLElement, options: { backdrop: 'static' }) => { dispose(): void; hide(): void; show(): void } } }).bootstrap.Modal(modalElement.value!, { backdrop: 'static' });
  modalElement.value?.addEventListener('hidden.bs.modal', () => {
    if (props.showReasons) {
      for (const feature of features) {
        if (editorFeatures.value[feature] !== pendingFeatures.value[feature]) {
          setEditorFeature(feature, pendingFeatures.value[feature]);
        }
      }
    }
    emit('close');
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
    aria-labelledby="features-heading"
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
            id="features-heading"
            class="modal-title h5"
          >{{ t('editor.featuresTitle') }}</h2>
          <button
            class="btn-close"
            type="button"
            :aria-label="t('editor.close')"
            @click="close"
          ></button>
        </div>
        <div
          class="modal-body"
        >
          <p>{{ t(props.showReasons ? 'editor.hiddenFeatureReasonsIntro' : 'editor.featuresExplanation') }}</p>
          <div
            v-for="feature in features"
            class="form-check form-switch mb-2"
            :key="feature"
          >
            <input
              :id="`feature-${feature}`"
              class="form-check-input"
              type="checkbox"
              :checked="props.showReasons ? pendingFeatures[feature] : editorFeatures[feature]"
              @change="props.showReasons ? pendingFeatures[feature] = ($event.target as HTMLInputElement).checked : setEditorFeature(feature, ($event.target as HTMLInputElement).checked)"
            />
            <label
              class="form-check-label"
              :for="`feature-${feature}`"
            >{{ t(`editor.feature_${feature}`) }}</label>
            <p
              v-if="props.showReasons"
              class="form-text mb-0"
            >{{ t(`editor.hiddenReason_${feature}`) }}</p>
          </div>
        </div>
        <div
          class="modal-footer"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="close"
          >{{ t('editor.close') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
