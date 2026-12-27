<script setup lang="ts">
import VariableTemplatePreview from '../../../variables/controls/VariableTemplatePreview.vue';
import { editorFeatures, type EditorFeature } from '../../../../modules/preferences/featurePreferenceService';
import HiddenFeatureWarning from '../../../controls/HiddenFeatureWarning.vue';
import { findTokenReferenceNames } from '../../../../services/variableReferenceService';
import { computed, inject, ref, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import IconOnlyButton from '../../../controls/IconOnlyButton.vue';
import StepCard from '../../StepCard.vue';

interface LocaleOverride { active: boolean; locale: string; value: string }

const props = defineProps<{
  actionLabel: string;
  editing: boolean;
  effectiveLocale: string;
  effectiveValue: string;
  hasLocaleOverride: boolean;
  index: number;
  invalid: boolean;
  localeOverrides: LocaleOverride[];
  step: unknown;
  stepCount: number;
  timeout: unknown;
  variableName?: string;
}>();
const emit = defineEmits<{
  'add-locale-override': [];
  'edit-locale-override': [override: LocaleOverride];
  'remove-locale-override': [override: LocaleOverride];
  clone: [];
  edit: [];
  move: [direction: -1 | 1];
  remove: [];
  'update:timeout': [timeout: number | string];
}>();
const { t } = useTranslation();
const localeOverridesSelected = ref(false);
const isSummary = inject<ComputedRef<boolean>>('stagehandStepSummary', computed(() => false));
const variableContext = inject<ComputedRef<{ locale: string }> | undefined>('stagehandVariableContext', undefined);

/*
Selects the authored assertion value for the active locale.
---
Inputs: The assertion step and active plan locale.
---
Output: The locale override or default value before variable resolution.
*/
const expectedTemplate = computed(
  () => {
    const step = props.step as { expected?: { default?: unknown; locales?: Record<string, unknown> } };
    const expected = step.expected;
    const locale = variableContext?.value.locale;
    const override = locale === undefined ? undefined : Object.entries(expected?.locales ?? {}).find(([key]) => key.toLowerCase() === locale.toLowerCase())?.[1];
    return typeof override === 'string' ? override : typeof expected?.default === 'string' ? expected.default : props.effectiveValue;
  }
);

/*
Determines the locator summary for the localized assertion step.
---
Inputs: The assertion step locator.
---
Output: The role and optional accessible name.
*/
const target = computed(
  () => {
    const locator = (props.step as { locator?: { name?: string; role?: string; css?: string; xpath?: string; label?: string } }).locator;
    return locator?.css !== undefined ? `${t('editor.cssSelector')}: ${locator.css}` : locator?.xpath !== undefined ? `${t('editor.xpathSelector')}: ${locator.xpath}` : locator?.label !== undefined ? `${t('editor.label')}: ${locator.label}` : `${locator?.role ?? ''}${locator?.name ? `: ${locator.name}` : ''}`;
  }
);

/*
Collects the hidden features affecting this assertion summary.
---
Inputs: The assertion summary and feature preferences.
---
Output: Features to include in the consolidated warning.
*/
const hiddenFeatures = computed(
  () => {
    const features: EditorFeature[] = [];
    if ((props.variableName || findTokenReferenceNames(props.step).length > 0) && !editorFeatures.value.variables) features.push('variables');
    if (props.hasLocaleOverride && !editorFeatures.value.locale) features.push('locale');
    return features;
  }
);
</script>

<template>
  <StepCard
    :action-label="props.actionLabel"
    :name="typeof props.step === 'object' && props.step !== null && 'name' in props.step && typeof props.step.name === 'string' ? props.step.name : undefined"
    :description="typeof props.step === 'object' && props.step !== null && 'description' in props.step && typeof props.step.description === 'string' ? props.step.description : undefined"
    :editing="props.editing"
    :index="props.index"
    :invalid="props.invalid"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @edit="emit('edit')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
    @update:timeout="emit('update:timeout', $event)"
  >
    <template
      v-if="props.editing && !isSummary && editorFeatures.locale"
      #tabs
    >
      <ul
        class="nav nav-tabs card-header-tabs"
        role="tablist"
      >
        <li
          class="nav-item"
          role="presentation"
        >
          <button
            :id="`step-default-tab-${props.index}`"
            :class="['nav-link', { active: !localeOverridesSelected }]"
            type="button"
            role="tab"
            :aria-controls="`step-default-panel-${props.index}`"
            :aria-selected="!localeOverridesSelected"
            @click="localeOverridesSelected = false"
          >{{ t('editor.defaultTab') }}</button>
        </li>
        <li
          class="nav-item"
          role="presentation"
        >
          <button
            :id="`step-locale-overrides-tab-${props.index}`"
            :class="['nav-link', { active: localeOverridesSelected }]"
            type="button"
            role="tab"
            :aria-controls="`step-locale-overrides-panel-${props.index}`"
            :aria-selected="localeOverridesSelected"
            @click="localeOverridesSelected = true"
          >{{ t('editor.localeOverrides') }}</button>
        </li>
      </ul>
    </template>
    <section
      v-if="!props.editing || isSummary || !editorFeatures.locale || !localeOverridesSelected"
      :id="props.editing && !isSummary && editorFeatures.locale ? `step-default-panel-${props.index}` : undefined"
      :aria-labelledby="props.editing && !isSummary && editorFeatures.locale ? `step-default-tab-${props.index}` : undefined"
      :role="props.editing && !isSummary && editorFeatures.locale ? 'tabpanel' : undefined"
    >
      <p class="mb-0 text-break">
        <span class="text-body-secondary">
          <VariableTemplatePreview
            :text="target"
            :step="props.step"
            acronyms
          /> → </span>
        <span class="text-primary fw-bold"><VariableTemplatePreview
          :text="expectedTemplate"
          :step="props.step"
        /></span>
        <HiddenFeatureWarning
          v-if="hiddenFeatures.length > 0"
          :features="hiddenFeatures"
        />
      </p>
      <slot></slot>
    </section>
    <section v-else :id="`step-locale-overrides-panel-${props.index}`" role="tabpanel" :aria-labelledby="`step-locale-overrides-tab-${props.index}`">
      <div class="d-flex align-items-center justify-content-between gap-3 mb-3">
        <h4 class="h6 mb-0">{{ t('editor.localeOverrides') }}</h4>
        <IconOnlyButton v-if="props.editing" class="btn btn-secondary btn-sm" icon="fa-solid fa-plus" :label="t('editor.add')" @click="emit('add-locale-override')" />
      </div>
      <p v-if="props.localeOverrides.length === 0" class="mb-0 text-body-secondary">{{ t('editor.noLocaleOverrides') }}</p>
      <ul v-else class="list-group">
        <li v-for="override in props.localeOverrides" :key="override.locale" :class="['list-group-item', 'd-flex', 'align-items-center', 'justify-content-between', 'gap-3', { 'border-primary': override.active, 'locale-override-active': override.active }]">
          <span class="text-break"><span class="font-monospace">{{ override.locale }}</span>: {{ override.value }}</span>
          <span v-if="props.editing" class="btn-group btn-group-sm" role="group">
            <IconOnlyButton class="btn btn-outline-secondary" icon="fa-solid fa-pen" :label="t('editor.edit')" @click="emit('edit-locale-override', override)" />
            <IconOnlyButton class="btn btn-outline-danger" icon="fa-solid fa-minus" :label="t('editor.remove')" @click="emit('remove-locale-override', override)" />
          </span>
        </li>
      </ul>
    </section>
  </StepCard>
</template>

<style scoped>
.locale-override-active {
  border-top-width: var(--bs-border-width) !important;
  position: relative;
  z-index: 1;
}
</style>
