<script setup lang="ts">
import { computed, ref } from 'vue';
import { useTranslation } from 'i18next-vue';
import { setEditorFeature, type EditorFeature } from '../../modules/preferences/featurePreferenceService';
import ConfirmationModal from './dialogs/ConfirmationModal.vue';
import FeatureSettingsDialog from './FeatureSettingsDialog.vue';

const props = defineProps<{ feature?: EditorFeature; features?: EditorFeature[] }>();
const { t } = useTranslation();
const open = ref(false);

/*
Collects the distinct hidden features represented by this warning.
---
Inputs: A single feature or the feature list supplied by the surrounding card.
---
Output: An ordered list without duplicates.
*/
const warningFeatures = computed(
  () => [...new Set(props.features ?? (props.feature === undefined ? [] : [props.feature]))]
);

/*
Describes the hidden features for hover and assistive technology.
---
Inputs: The current warning features and interface language.
---
Output: Localized warning text and feature names.
*/
const warningLabel = computed(
  () => `${t(warningFeatures.value.length === 1 ? 'editor.hiddenFeatureTitle' : 'editor.hiddenFeatureReasonsTitle')}: ${warningFeatures.value.map((feature) => t(`editor.feature_${feature}`)).join(', ')}`
);

/*
Enables the hidden interface feature after confirmation.
---
Inputs: The feature associated with this warning.
---
Output: The preference is enabled without altering the plan.
*/
function enableFeature(): void {
  const feature = warningFeatures.value[0];
  if (feature !== undefined) {
    setEditorFeature(feature, true);
  }
  open.value = false;
}
</script>

<template>
  <span>
    <button
      class="border-0 bg-transparent p-0 ms-2 text-warning"
      type="button"
      :aria-label="warningLabel"
      :title="warningLabel"
      @click.stop="open = true"
    ><i
      class="fa-solid fa-triangle-exclamation"
      aria-hidden="true"
    ></i></button>
    <Teleport to="body">
      <ConfirmationModal
        v-if="open && warningFeatures.length === 1"
        :cancel-label="t('editor.close')"
        :confirm-label="t('editor.hiddenFeatureEnable')"
        :message="t('editor.hiddenFeatureMessage', { feature: t(`editor.feature_${warningFeatures[0]}`) })"
        :title="t('editor.hiddenFeatureTitle')"
        @cancel="open = false"
        @confirm="enableFeature"
      />
      <FeatureSettingsDialog
        v-if="open && warningFeatures.length > 1"
        :features="warningFeatures"
        :show-reasons="true"
        @close="open = false"
      />
    </Teleport>
  </span>
</template>
