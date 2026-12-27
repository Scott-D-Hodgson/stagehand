<script setup lang="ts">
import { computed, inject, type ComputedRef } from 'vue';
import { useTranslation } from 'i18next-vue';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { previewVariableTemplateParts } from '../../../modules/preferences/hiddenVariableService';
import AcronymText from '../../controls/AcronymText.vue';

type VariableContext = { locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown };
const props = defineProps<{ text: string; step?: unknown; acronyms?: boolean }>();
const { t } = useTranslation();
const caseContext = inject<ComputedRef<VariableContext> | undefined>('stagehandVariableContext', undefined);
const stepContext = inject<ComputedRef<VariableContext> | undefined>('stagehandHiddenVariableContext', undefined);

/*
Resolves each variable in the current context for display.
---
Inputs: The authored text, variable scopes, and active locale.
---
Output: Literal and safely resolved variable segments.
*/
const parts = computed(
  () => {
    const context = stepContext?.value ?? caseContext?.value;
    return previewVariableTemplateParts({ text: props.text, context: context === undefined ? undefined : { ...context, step: props.step ?? context.step }, redacted: t('editor.protectedVariableRedacted'), unavailable: (name) => t('editor.variableUnavailable', { name }) });
  }
);
</script>

<template>
  <template
    v-for="(part, index) in parts"
    :key="index"
  ><code
    v-if="part.kind === 'variable'"
    :title="`${t('editor.variable')}: ${part.name}${part.locale ? ` (${part.locale})` : ''}`"
  >{{ part.value }}</code><AcronymText
    v-else-if="props.acronyms"
    :text="part.value"
  /><template v-else>{{ part.value }}</template></template>
</template>
