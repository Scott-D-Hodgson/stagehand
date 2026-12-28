<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import AcronymText from '../controls/AcronymText.vue';
import VariableTemplatePreview from '../variables/controls/VariableTemplatePreview.vue';

const props = defineProps<{ step?: unknown }>();
const { t } = useTranslation();

/*
Identifies the locator fields present on the Step.
---
Inputs: The current Step draft.
---
Output: A locator record or an empty record for incomplete drafts.
*/
const locator = computed(
  () => {
    const step = props.step;
    if (typeof step !== 'object' || step === null || !('locator' in step) || typeof step.locator !== 'object' || step.locator === null) return {};
    return step.locator as Record<string, unknown>;
  }
);

/*
Selects the locator type and its primary value.
---
Inputs: The locator's authored fields.
---
Output: A localized type label and its string value.
*/
const target = computed(
  () => {
    if (typeof locator.value.css === 'string') return { label: t('editor.cssSelector'), value: locator.value.css };
    if (typeof locator.value.xpath === 'string') return { label: t('editor.xpathSelector'), value: locator.value.xpath };
    if (typeof locator.value.label === 'string') return { label: t('editor.label'), value: locator.value.label };
    return { label: t('editor.role'), value: typeof locator.value.role === 'string' ? locator.value.role : '' };
  }
);
</script>

<template>
  <section
    :aria-label="t('editor.locator')"
  >
    <p
      class="mb-0 fw-semibold"
    >{{ t('editor.locator') }}</p>
    <p
      class="mb-0 text-body-secondary text-break"
    ><AcronymText
      :text="target.label"
    />: <VariableTemplatePreview
      :text="target.value"
      :step="props.step"
    /></p>
    <p
      v-if="typeof locator.name === 'string' && locator.name.length > 0"
      class="mb-0 text-body-secondary text-break"
    >{{ t('editor.accessibleName') }}: <VariableTemplatePreview
      :text="locator.name"
      :step="props.step"
    /></p>
    <p
      v-if="typeof locator.innerText === 'string'"
      class="mb-0 text-body-secondary text-break"
    >{{ t('editor.innerText') }}: <VariableTemplatePreview
      :text="locator.innerText"
      :step="props.step"
    /></p>
  </section>
</template>
