<script setup lang="ts">
import LocalizedAssertionStepDetails from './LocalizedAssertionStepDetails.vue';
import VariableTemplatePreview from '../../../variables/controls/VariableTemplatePreview.vue';
import { useTranslation } from 'i18next-vue';
import type { AssertValueStepDraft } from '../models/assertValueStepDraft';

interface LocaleOverride { active: boolean; locale: string; value: string }

const props = defineProps<{ actionLabel: string; editing: boolean; effectiveLocale: string; effectiveValue: string; hasLocaleOverride: boolean; index: number; invalid: boolean; localeOverrides: LocaleOverride[]; step: AssertValueStepDraft; stepCount: number; timeout: unknown; variableName?: string }>();
const emit = defineEmits<{ 'add-locale-override': []; 'edit-locale-override': [override: LocaleOverride]; 'remove-locale-override': [override: LocaleOverride]; clone: []; edit: []; move: [direction: -1 | 1]; remove: []; 'update:timeout': [timeout: number | string] }>();
const { t } = useTranslation();
</script>

<template>
  <LocalizedAssertionStepDetails
    v-bind="props"
    @add-locale-override="emit('add-locale-override')"
    @clone="emit('clone')"
    @edit="emit('edit')"
    @edit-locale-override="emit('edit-locale-override', $event)"
    @move="emit('move', $event)"
    @remove="emit('remove')"
    @remove-locale-override="emit('remove-locale-override', $event)"
    @update:timeout="emit('update:timeout', $event)"
  >
    <p
      v-if="typeof props.step.locator === 'object' && props.step.locator !== null && 'innerText' in props.step.locator && typeof props.step.locator.innerText === 'string'"
      class="mb-0 text-body-secondary text-break"
    >{{ t('editor.innerText') }}: <VariableTemplatePreview
      :text="props.step.locator.innerText"
      :step="props.step"
    /></p>
  </LocalizedAssertionStepDetails>
</template>
