<script setup lang="ts">
import AcronymText from '../../controls/AcronymText.vue';
import { computed, inject, ref, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import IconOnlyButton from '../../controls/IconOnlyButton.vue';
import StepWatermark from '../StepWatermark.vue';
import LocatorChooserDialog from '../action/dialogs/LocatorChooserDialog.vue';
import LocatorValueDialog from '../action/dialogs/LocatorValueDialog.vue';
import type { LocatorPreference } from '../../../modules/preferences/locatorPreferenceService';
import { previewVariableTemplate } from '../../../modules/preferences/hiddenVariableService';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';

const props = defineProps<{ editing: boolean; locator: unknown }>();
const emit = defineEmits<{ save: [locator: Record<string, string>] }>();
const { t } = useTranslation();
const chooserOpen = ref(false);
const selectedType = ref<LocatorPreference>();
const variableContext = inject<ComputedRef<{ locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown }>>('stagehandHiddenVariableContext');

/*
Resolves locator text using the active locale without exposing protected values.
---
Inputs: An authored locator field and its effective variable context.
---
Output: A safe, locale-aware display value.
*/
function preview(text: string): string {
  return previewVariableTemplate({ text, context: variableContext?.value, redacted: t('editor.protectedVariableRedacted'), unavailable: (name) => t('editor.variableUnavailable', { name }) });
}

/*
Summarizes the current locator for the Step page.
---
Inputs: The current locator draft.
---
Output: A readable target and inner-text condition.
*/
const summary = computed(
  () => {
    const locator = props.locator;
    if (typeof locator !== 'object' || locator === null) return { target: '', innerText: '' };
    const innerText = 'innerText' in locator && typeof locator.innerText === 'string' ? preview(locator.innerText) : '';
    if ('css' in locator && typeof locator.css === 'string') return { target: `${t('editor.cssSelector')}: ${preview(locator.css)}`, innerText };
    if ('xpath' in locator && typeof locator.xpath === 'string') return { target: `${t('editor.xpathSelector')}: ${preview(locator.xpath)}`, innerText };
    if ('label' in locator && typeof locator.label === 'string') return { target: `${t('editor.label')}: ${preview(locator.label)}`, innerText: '' };
    if ('role' in locator && typeof locator.role === 'string') return { target: `${t('editor.role')}: ${preview(locator.role)}${'name' in locator && typeof locator.name === 'string' && locator.name ? `: ${preview(locator.name)}` : ''}`, innerText: '' };
    return { target: '', innerText: '' };
  }
);

/*
Selects the watermark for the current locator type.
---
Inputs: The current locator draft.
---
Output: A decorative Font Awesome icon class.
*/
const locatorIcon = computed(
  () => {
    const locator = props.locator;
    if (typeof locator !== 'object' || locator === null) return 'fa-solid fa-crosshairs';
    if ('css' in locator) return 'fa-solid fa-brackets-curly';
    if ('xpath' in locator) return 'fa-solid fa-diagram-project';
    if ('role' in locator) return 'fa-solid fa-user-tag';
    if ('label' in locator) return 'fa-solid fa-tag';
    return 'fa-solid fa-crosshairs';
  }
);

/*
Opens the fields for the selected locator type.
---
Inputs: The locator type chosen in the first dialog.
---
Output: The chooser closes and the locator form opens.
*/
function chooseType(type: LocatorPreference): void {
  chooserOpen.value = false;
  selectedType.value = type;
}

/*
Applies the locator supplied by the dialog.
---
Inputs: A validated locator.
---
Output: A saved locator and closed dialog.
*/
function saveLocator(locator: Record<string, string>): void {
  selectedType.value = undefined;
  emit('save', locator);
}
</script>

<template>
  <div>
    <div
      class="locator-background position-relative overflow-hidden"
    >
      <StepWatermark
        :icon="locatorIcon"
      />
      <div
        class="position-relative"
      >
        <IconOnlyButton
          v-if="props.editing"
          class="btn btn-outline-primary my-1"
          icon="fa-solid fa-right-left"
          :label="t('editor.change')"
          @click="chooserOpen = true"
        />
        <p
          class="mb-0 text-break"
        >
          <AcronymText
            :text="summary.target"
          />
        </p>
        <p
          v-if="summary.innerText"
          class="mb-0 text-body-secondary text-break"
        >{{ t('editor.innerText') }}: {{ summary.innerText }}</p>
      </div>
    </div>
    <LocatorChooserDialog
      v-if="chooserOpen"
      @choose="chooseType"
      @close="chooserOpen = false"
    />
    <LocatorValueDialog
      v-if="selectedType !== undefined"
      :locator="props.locator"
      :type="selectedType"
      @close="selectedType = undefined"
      @save="saveLocator"
    />
  </div>
</template>

<style scoped>
.locator-background {
  margin: calc(-1 * var(--bs-accordion-body-padding-y, 1rem)) calc(-1 * var(--bs-accordion-body-padding-x, 1.25rem));
  padding: var(--bs-accordion-body-padding-y, 1rem) var(--bs-accordion-body-padding-x, 1.25rem);
}
</style>
