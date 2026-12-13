<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useTranslation } from 'i18next-vue';
import { editorFeatures } from '../../../../modules/preferences/featurePreferenceService';
import StepDescription from '../../StepDescription.vue';
import StepWatermark from '../../StepWatermark.vue';
import StepTimeoutOverride from '../../StepTimeoutOverride.vue';
import ScrollIntoViewOption from '../../ScrollIntoViewOption.vue';
import WaitReferences from '../../../waits/WaitReferences.vue';
import type { ClickStepDraft } from '../models/clickStepDraft';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; step: ClickStepDraft }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; save: [defaultPanel?: boolean] }>();
const route = useRoute();
const { t } = useTranslation();
const requestStepPanelChange = inject<(changePanel: () => void) => void>('stagehandRequestStepPanelChange', (changePanel) => changePanel());
const selectedTab = ref<'overrides' | 'waits'>(editorFeatures.value.overrides ? 'overrides' : 'waits');
watch(editorFeatures, (features) => {
  if (!features.overrides && selectedTab.value === 'overrides') {
    selectedTab.value = 'waits';
  }
});

/*
Summarizes the selected Click locator without editing it.
---
Inputs: The current local Click draft.
---
Output: A labelled target and optional inner-text condition.
*/
const locatorSummary = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null) return { target: '', innerText: '' };
    const innerText = 'innerText' in locator && typeof locator.innerText === 'string' ? locator.innerText : '';
    if ('css' in locator && typeof locator.css === 'string') return { target: `${t('editor.cssSelector')}: ${locator.css}`, innerText };
    if ('xpath' in locator && typeof locator.xpath === 'string') return { target: `${t('editor.xpathSelector')}: ${locator.xpath}`, innerText };
    if ('label' in locator && typeof locator.label === 'string') return { target: `${t('editor.label')}: ${locator.label}`, innerText: '' };
    if ('role' in locator && typeof locator.role === 'string') return { target: `${t('editor.role')}: ${locator.role}${'name' in locator && typeof locator.name === 'string' && locator.name ? `: ${locator.name}` : ''}`, innerText: '' };
    return { target: '', innerText: '' };
  }
);

/*
Selects the watermark icon for the Click locator type.
---
Inputs: The current local locator.
---
Output: The decorative icon class for the locator card.
*/
const locatorIcon = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null) return 'fa-solid fa-crosshairs';
    if ('css' in locator) return 'fa-solid fa-brackets-curly';
    if ('xpath' in locator) return 'fa-solid fa-diagram-project';
    if ('role' in locator) return 'fa-solid fa-user-tag';
    if ('label' in locator) return 'fa-solid fa-tag';
    return 'fa-solid fa-crosshairs';
  }
);
</script>

<template>
  <section
    aria-label="Click step details"
  >
    <template
      v-if="props.editing"
    >
      <StepDescription
        :editing="true"
      />
      <button
        class="btn btn-primary mt-3"
        type="button"
        @click="emit('save', true)"
      >{{ t('editor.apply') }}</button>
    </template>
    <dl
      v-else
    >
      <StepDescription
        :editing="false"
      />
    </dl>
    <article
      class="card shadow-sm mt-4 overflow-hidden"
    >
      <div
        class="card-body position-relative"
      >
        <StepWatermark
          :icon="locatorIcon"
        />
        <h2
          class="h3"
        >
          <RouterLink
            :to="route.params.sharedStepsId ? { name: 'shared-step-locator', params: { sharedStepsId: route.params.sharedStepsId, stepIndex: route.params.stepIndex } } : { name: 'step-locator', params: { cardIndex: route.params.cardIndex, stepIndex: route.params.stepIndex } }"
            class="stretched-link text-decoration-none"
          >{{ t('editor.locator') }}</RouterLink>
        </h2>
        <p
          class="mb-0 text-break"
        >{{ locatorSummary.target }}</p>
        <p
          v-if="locatorSummary.innerText"
          class="mb-0 text-body-secondary text-break"
        >{{ t('editor.innerText') }}: {{ locatorSummary.innerText }}</p>
      </div>
    </article>
    <ul
      class="nav nav-pills my-3"
      role="tablist"
    >
      <li
        v-if="editorFeatures.overrides"
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'overrides' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'overrides'; })"
        >{{ t('editor.overridesTab') }}</button>
      </li>
      <li
        class="nav-item"
        role="presentation"
      >
        <button
          :class="['nav-link', { active: selectedTab === 'waits' }]"
          type="button"
          @click="requestStepPanelChange(() => { selectedTab = 'waits'; })"
        >{{ t('editor.waits') }}</button>
      </li>
    </ul>
    <div
      class="card shadow-sm bg-body-tertiary"
    >
      <div
        class="card-body"
      >
        <template
          v-if="selectedTab === 'overrides'"
        >
          <h2
            class="h3"
          >{{ t('editor.overridesTab') }}</h2>
          <StepTimeoutOverride
            v-if="props.editing"
            :id-prefix="`click-${props.index}`"
            :inherited-timeout="props.inheritedTimeout"
            :timeout="props.step.timeout"
            @update:timeout="emit('update:timeout', $event)"
          />
          <dl
            v-else
            class="mb-0"
          >
            <dt>{{ t('editor.stepTimeout') }}</dt>
            <dd>{{ props.step.timeout ?? t('editor.inherited') }}</dd>
          </dl>
          <ScrollIntoViewOption
            :editing="props.editing"
            :id-prefix="`click-${props.index}`"
            :scroll-into-view="props.step.scrollIntoView !== false"
            @update:scroll-into-view="emit('update:scroll-into-view', $event)"
          />
          <button
            v-if="props.editing"
            class="btn btn-primary mt-3 d-block"
            type="button"
            :disabled="typeof props.step.timeout === 'number' && (!Number.isInteger(props.step.timeout) || props.step.timeout < 1)"
            @click="emit('save')"
          >{{ t('editor.apply') }}</button>
        </template>
        <WaitReferences
          v-else
          :after="Array.isArray(props.step.after) ? props.step.after : []"
          :before="Array.isArray(props.step.before) ? props.step.before : []"
          :editing="props.editing"
          @update:after="emit('update:after', $event)"
          @update:before="emit('update:before', $event)"
        />
      </div>
    </div>
  </section>
</template>
