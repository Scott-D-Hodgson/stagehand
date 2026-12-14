<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import StepWatermark from '../../StepWatermark.vue';

const props = defineProps<{ locator: unknown }>();
const route = useRoute();
const { t } = useTranslation();

/*
Summarizes the current assertion locator.
---
Inputs: The imported or locally edited locator.
---
Output: Its target, optional text condition, and watermark icon.
*/
const summary = computed(
  () => {
    const locator = props.locator;
    if (typeof locator !== 'object' || locator === null) return { target: '', innerText: '', icon: 'fa-solid fa-crosshairs' };
    const innerText = 'innerText' in locator && typeof locator.innerText === 'string' ? locator.innerText : '';
    if ('css' in locator && typeof locator.css === 'string') return { target: `${t('editor.cssSelector')}: ${locator.css}`, innerText, icon: 'fa-solid fa-brackets-curly' };
    if ('xpath' in locator && typeof locator.xpath === 'string') return { target: `${t('editor.xpathSelector')}: ${locator.xpath}`, innerText, icon: 'fa-solid fa-diagram-project' };
    if ('label' in locator && typeof locator.label === 'string') return { target: `${t('editor.label')}: ${locator.label}`, innerText: '', icon: 'fa-solid fa-tag' };
    if ('role' in locator && typeof locator.role === 'string') return { target: `${t('editor.role')}: ${locator.role}${'name' in locator && typeof locator.name === 'string' && locator.name ? `: ${locator.name}` : ''}`, innerText: '', icon: 'fa-solid fa-user-tag' };
    return { target: '', innerText: '', icon: 'fa-solid fa-crosshairs' };
  }
);
</script>

<template>
  <article
    class="card shadow-sm overflow-hidden"
  >
    <div
      class="card-body position-relative"
    >
      <StepWatermark
        :icon="summary.icon"
      />
      <h3
        class="h4"
      >
        <RouterLink
          class="stretched-link text-decoration-none"
          :to="route.params.sharedStepsId ? { name: 'shared-step-locator', params: { sharedStepsId: route.params.sharedStepsId, stepIndex: route.params.stepIndex } } : { name: 'step-locator', params: { cardIndex: route.params.cardIndex, stepIndex: route.params.stepIndex } }"
        >{{ t('editor.locator') }}</RouterLink>
      </h3>
      <p
        class="mb-0 text-break"
      >{{ summary.target }}</p>
      <p
        v-if="summary.innerText"
        class="mb-0 text-body-secondary text-break"
      >{{ t('editor.innerText') }}: {{ summary.innerText }}</p>
    </div>
  </article>
</template>
