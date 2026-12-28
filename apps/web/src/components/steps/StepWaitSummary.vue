<script setup lang="ts">
import { computed } from 'vue';
import { useTranslation } from 'i18next-vue';
import AcronymText from '../controls/AcronymText.vue';
import VariableTemplatePreview from '../variables/controls/VariableTemplatePreview.vue';
import { isDelayWaitDraft } from '../waits/models/delayWaitDraft';
import { isCssLocatorWaitDraft } from '../waits/models/cssLocatorWaitDraft';
import { isXPathLocatorWaitDraft } from '../waits/models/xpathLocatorWaitDraft';
import { isRoleLocatorWaitDraft } from '../waits/models/roleLocatorWaitDraft';
import { isLabelLocatorWaitDraft } from '../waits/models/labelLocatorWaitDraft';
import { isPageStateWaitDraft } from '../waits/models/pageStateWaitDraft';
import { isClockTimeWaitDraft } from '../waits/models/clockTimeWaitDraft';

const props = defineProps<{ step?: unknown; position: 'before' | 'after' }>();
const { t } = useTranslation();

/*
Reads the ordered wait list from the Step draft.
---
Inputs: The Step and requested wait position.
---
Output: The original wait entries, or an empty list.
*/
const waits = computed(
  () => {
    const step = props.step;
    if (typeof step !== 'object' || step === null || !(props.position in step)) return [];
    const value = (step as Record<string, unknown>)[props.position];
    return Array.isArray(value) ? value : [];
  }
);

/*
Describes one wait without exposing an environment value.
---
Inputs: An authored or recovered wait entry.
---
Output: A localized wait label and optional value for safe preview.
*/
function describeWait(item: unknown): { label: string; value?: string } {
  if (isDelayWaitDraft(item)) return { label: t('editor.waitForDelay'), value: `${item.delay} ms` };
  if (isClockTimeWaitDraft(item)) return { label: t('editor.waitForClockTime'), value: item.waitUntil };
  if (isPageStateWaitDraft(item)) return { label: t('editor.waitForState'), value: item.waitForState };
  if (isCssLocatorWaitDraft(item)) return { label: t('editor.waitForCssLocator'), value: item.waitFor.css };
  if (isXPathLocatorWaitDraft(item)) return { label: t('editor.waitForXpathLocator'), value: item.waitFor.xpath };
  if (isLabelLocatorWaitDraft(item)) return { label: t('editor.waitForLabelLocator'), value: item.waitFor.label };
  if (isRoleLocatorWaitDraft(item)) return { label: t('editor.waitForRoleLocator'), value: `${item.waitFor.role}${item.waitFor.name ? `: ${item.waitFor.name}` : ''}` };
  return { label: t('editor.unsupportedWait') };
}
</script>

<template>
  <section
    v-if="waits.length > 0"
    class="mb-2"
    :aria-label="t(props.position === 'before' ? 'editor.waitsBefore' : 'editor.waitsAfter')"
  >
    <p
      class="mb-0 fw-semibold"
    >{{ t(props.position === 'before' ? 'editor.waitsBefore' : 'editor.waitsAfter') }}</p>
    <ul
      class="mb-0"
    >
      <li
        v-for="(item, index) in waits"
        :key="index"
      ><AcronymText
        :text="describeWait(item).label"
      /><template
        v-if="describeWait(item).value !== undefined"
      >: <VariableTemplatePreview
        :text="describeWait(item).value ?? ''"
        :step="props.step"
        acronyms
      /></template></li>
    </ul>
  </section>
</template>
