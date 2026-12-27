<script setup lang="ts">
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import { parseVariableTemplate } from '@stagehand/plan-schema';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { resolveHiddenVariable } from '../../../modules/preferences/hiddenVariableService';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';

const props = defineProps<{ text: string }>();
const { t } = useTranslation();
const context = inject<ComputedRef<{ locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown }>>('stagehandHiddenVariableContext');

/*
Previews tokenized text without exposing protected environment values.
---
Inputs: The authored text and active variable context.
---
Output: A safe resolved preview or an unavailable marker.
*/
const preview = computed(
  () => {
    const parsed = parseVariableTemplate(props.text);
    if (!parsed.valid) return props.text;
    return parsed.parts.map((part) => {
      if (part.kind === 'text') return part.value;
      if (context?.value === undefined) return t('editor.hiddenVariableUnknown');
      const result = resolveHiddenVariable({ ...context.value, name: part.name });
      return result.kind === 'literal' ? result.value : result.kind === 'missing' ? t('editor.variableUnavailable', { name: part.name }) : t('editor.hiddenVariableUnknown');
    }).join('');
  }
);
</script>

<template>
  <span
    class="text-break"
  >{{ preview }} <HiddenFeatureWarning
      feature="variables"
    /></span>
</template>
