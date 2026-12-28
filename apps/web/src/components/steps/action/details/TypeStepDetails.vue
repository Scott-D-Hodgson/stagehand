<script setup lang="ts">
import VariableTemplatePreview from '../../../variables/controls/VariableTemplatePreview.vue';
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import { parseVariableTemplate, resolveVariable, type VariableDefinition } from '@stagehand/plan-schema';
import type { CaseDraft, VariableDefinitionDraft } from '../../../../services/planDraftService';
import StepCard from '../../StepCard.vue';
import { editorFeatures, type EditorFeature } from '../../../../modules/preferences/featurePreferenceService';
import { findActiveLocaleValue } from '../../../../modules/preferences/hiddenLocaleService';
import HiddenFeatureWarning from '../../../controls/HiddenFeatureWarning.vue';
import { wholeTokenName } from '../../../../services/tokenValueService';
import { findTokenReferenceNames } from '../../../../services/variableReferenceService';
import { resolveHiddenVariable } from '../../../../modules/preferences/hiddenVariableService';
import { localDate } from '../../../../services/dateVariableService';

const props = defineProps<{ actionLabel: string; editing: boolean; index: number; invalid: boolean; prefix?: string; step: unknown; stepCount: number; timeout: unknown }>();
const emit = defineEmits<{ clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
const { t } = useTranslation();
const variableContext = inject<ComputedRef<{ locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft: CaseDraft | undefined }>>('stagehandVariableContext');

/*
Resolves the displayed Type value using the configured variable scopes.
---
Inputs: The Type step, Plan locale, and available variable definitions.
---
Output: A safe value preview and its matching locale, if available.
*/
const preview = computed(
  () => {
    const step = props.step as { text?: string; variables?: Record<string, VariableDefinition> };
    const name = typeof step.text === 'string' ? wholeTokenName(step.text) : undefined;
    const context = variableContext?.value;
    if (name === undefined && typeof step.text === 'string') {
      const parsed = parseVariableTemplate(step.text);
      if (!parsed.valid || context === undefined) return { value: step.text, locale: '', name: '' };
      const value = parsed.parts.map((part) => {
        if (part.kind === 'text') return part.value;
        const resolved = resolveHiddenVariable({ name: part.name, locale: context.locale, planVariables: context.planVariables, caseDraft: context.caseDraft, step });
        return resolved.kind === 'literal' ? resolved.value : resolved.kind === 'missing' ? t('editor.variableUnavailable', { name: part.name }) : t('editor.hiddenVariableUnknown');
      }).join('');
      return { value, locale: '', name: '' };
    }
    if (name === undefined) return { value: '', locale: '', name: '' };
    if (context === undefined) {
      return { value: t('editor.variableUnavailable', { name }), locale: '', name };
    }
    const caseData = context.caseDraft as (CaseDraft & { variables?: Record<string, VariableDefinition>; dataSets?: { default?: Record<string, VariableDefinition> } }) | undefined;
    const result = resolveVariable({ name, locale: context.locale, today: localDate(), planVariables: context.planVariables as Record<string, VariableDefinition>, caseVariables: caseData?.variables, dataSetVariables: caseData?.dataSets?.default, stepVariables: step.variables });
    if (!result.resolved) {
      return { value: t('editor.variableUnavailable', { name }), locale: '', name };
    }
    const definition = result.source === 'step' ? step.variables?.[name] : result.source === 'dataSet' ? caseData?.dataSets?.default?.[name] : result.source === 'case' ? caseData?.variables?.[name] : context.planVariables[name];
    const locale = findActiveLocaleValue(Object.keys(definition?.locales ?? {}).map((item) => ({ locale: item, value: item })), context.locale) ?? '';
    const value = typeof result.value === 'object' && result.value !== null ? (editorFeatures.value.variables ? `$${result.value.env}` : t('editor.hiddenVariableUnknown')) : String(result.value);
    return { value, locale, name };
  }
);

/*
Collects the hidden features affecting this step summary.
---
Inputs: The resolved preview and feature preferences.
---
Output: Features to include in the consolidated warning.
*/
const hiddenFeatures = computed(
  () => {
    const features: EditorFeature[] = [];
    if ((preview.value.name || findTokenReferenceNames(props.step).length > 0) && !editorFeatures.value.variables) features.push('variables');
    if (preview.value.locale && !editorFeatures.value.locale) features.push('locale');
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
    :step="props.step"
    :step-count="props.stepCount"
    :timeout="props.timeout"
    @clone="emit('clone')"
    @edit="emit('edit')"
    @move="emit('move', $event)"
    @remove="emit('remove')"
    @update:timeout="emit('update:timeout', $event)"
  >
    <template
      #value
    >
      <p
        class="mb-0 text-break"
      ><span
        class="text-primary fw-bold"
      >{{ props.prefix }}<VariableTemplatePreview
        :text="typeof (props.step as { text?: unknown }).text === 'string' ? (props.step as { text: string }).text : ''"
        :step="props.step"
      /></span><HiddenFeatureWarning
        v-if="hiddenFeatures.length > 0"
        :features="hiddenFeatures"
      /></p>
    </template>
  </StepCard>
</template>
