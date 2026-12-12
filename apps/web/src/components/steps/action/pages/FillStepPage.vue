<script setup lang="ts">
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import InteractionTextPage from './InteractionTextPage.vue';
import type { FillStepDraft } from '../models/fillStepDraft';
import { computed, watch } from 'vue';
import type { Locator } from '@stagehand/plan-schema';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; planLocale: string; step: FillStepDraft; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:step': [step: FillStepDraft]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; save: [defaultPanel?: boolean] }>();
let currentStep = props.step;
watch(() => props.step, (step) => { currentStep = step; }, { flush: 'sync' });

/*
Updates the local Fill draft while preserving all fields outside the form.
---
Inputs: The changed locator or value.
---
Output: A complete replacement draft for the parent to apply later.
*/
function updateStep(fields: { locator?: Locator; value?: string | { var: string } }): void {
  currentStep = { ...currentStep, ...fields };
  emit('update:step', currentStep);
}

/*
Reads the supported Role locator fields without assuming recovered data is valid.
---
Inputs: The selected Fill Step draft.
---
Output: Safe Role and Accessible name values for the existing editor.
*/
const roleLocator = computed(
  () => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null || !('role' in locator)) return { role: '', name: '' };
    return { role: typeof locator.role === 'string' ? locator.role : '', name: 'name' in locator && typeof locator.name === 'string' ? locator.name : '' };
  }
);

/*
Reads a supported locator without changing the recovered draft.
---
Inputs: The selected Fill Step's locator.
---
Output: A supported editable locator or an empty Role form.
*/
const targetLocator = computed(
  (): Locator => {
    const locator = props.step.locator;
    if (typeof locator !== 'object' || locator === null) return { role: '' };
    if ('role' in locator && typeof locator.role === 'string') return { role: locator.role, ...('name' in locator && typeof locator.name === 'string' ? { name: locator.name } : {}) };
    if ('css' in locator && typeof locator.css === 'string') return { css: locator.css, ...('innerText' in locator && typeof locator.innerText === 'string' ? { innerText: locator.innerText } : {}) };
    if ('xpath' in locator && typeof locator.xpath === 'string') return { xpath: locator.xpath, ...('innerText' in locator && typeof locator.innerText === 'string' ? { innerText: locator.innerText } : {}) };
    if ('label' in locator && typeof locator.label === 'string') return { label: locator.label };
    return { role: '' };
  }
);

/*
Reads a Fill value while retaining incomplete data in the original draft.
---
Inputs: The selected Fill Step draft.
---
Output: A literal or variable reference that can be displayed in the form.
*/
const formValue = computed(
  () => {
    const value = props.step.value;
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value !== null && 'var' in value && typeof value.var === 'string') return { var: value.var };
    return '';
  }
);
</script>

<template>
  <InteractionTextPage
    :after="Array.isArray(props.step.after) ? props.step.after : []"
    :before="Array.isArray(props.step.before) ? props.step.before : []"
    :editing="props.editing"
    :index="props.index"
    :inherited-timeout="props.inheritedTimeout"
    kind="fill"
    :target-locator="targetLocator"
    :name="roleLocator.name"
    :plan-locale="props.planLocale"
    :role="roleLocator.role"
    :scroll-into-view="props.step.scrollIntoView !== false"
    :text="formValue"
    :timeout="props.step.timeout"
    :variables="props.variables"
    @save="emit('save', $event)"
    @update:after="emit('update:after', $event)"
    @update:before="emit('update:before', $event)"
    @update:locator="updateStep({ locator: $event })"
    @update:target-locator="updateStep({ locator: $event })"
    @update:scroll-into-view="emit('update:scroll-into-view', $event)"
    @update:text="updateStep({ value: $event })"
    @update:timeout="emit('update:timeout', $event)"
  />
</template>
