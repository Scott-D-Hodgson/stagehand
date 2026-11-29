<script setup lang="ts">
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import HiddenFeatureWarning from '../../controls/HiddenFeatureWarning.vue';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { resolveHiddenVariable } from '../../../modules/preferences/hiddenVariableService';

const props = defineProps<{ name: string }>();
const { t } = useTranslation();
const context = inject<ComputedRef<{ locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown }>>('stagehandHiddenVariableContext');

/*
Resolves the hidden variable using the same scopes as execution preparation.
---
Inputs: The active plan locale, variable name, and plan/case/step scopes.
---
Output: A safe literal preview or a message when the runtime value is unknown.
*/
const value = computed(
  () => {
    const current = context?.value;
    if (current === undefined) {
      return t('editor.hiddenVariableUnknown');
    }
    const result = resolveHiddenVariable({ ...current, name: props.name });
    if (result.kind === 'missing') {
      return t('editor.variableUnavailable', { name: props.name });
    }
    return result.kind === 'runtime' ? t('editor.hiddenVariableUnknown') : result.value;
  }
);
</script>

<template>
  <span
    class="text-break"
  >
    {{ value }}
    <HiddenFeatureWarning
      feature="variables"
    />
  </span>
</template>
