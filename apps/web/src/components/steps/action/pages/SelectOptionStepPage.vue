<script setup lang="ts">
import { computed, watch } from 'vue';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import InteractionTextPage from './InteractionTextPage.vue';
import type { SelectOptionStepDraft } from '../models/selectOptionStepDraft';
import type { Locator } from '@stagehand/plan-schema';

type SelectionValue = string | { var: string };
const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; planLocale: string; step: SelectOptionStepDraft; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:step': [step: SelectOptionStepDraft]; 'update:scroll-into-view': [enabled: boolean]; 'update:timeout': [timeout: number | string]; save: [defaultPanel?: boolean] }>();
let currentStep = props.step;
watch(() => props.step, (step) => { currentStep = step; }, { flush: 'sync' });

/*
Reads the supported Role locator fields without assuming recovered data is valid.
---
Inputs: The selected Select option Step draft.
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
Reads a supported locator without changing the recovered Step draft.
---
Inputs: The selected Select option Step's locator.
---
Output: An editable locator or an empty Role form.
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
Determines which mutually exclusive option-selection field is active.
---
Inputs: The current draft's Value and Label fields.
---
Output: The selected mode.
*/
const selectionMode = computed(
  () => props.step.value === undefined ? 'label' : 'value'
);

/*
Reads a selection while retaining incomplete data in the original draft.
---
Inputs: The selected Step's Value or Label.
---
Output: A literal or variable reference that can be displayed in the form.
*/
const formSelection = computed(
  () => {
    const selection = props.step.value ?? props.step.label;
    if (typeof selection === 'string') return selection;
    if (typeof selection === 'object' && selection !== null && 'var' in selection && typeof selection.var === 'string') return { var: selection.var };
    return '';
  }
);

/*
Updates the selected Step locator without changing other draft fields.
---
Inputs: A replacement Role locator.
---
Output: A complete replacement draft for the parent.
*/
function updateLocator(locator: Locator): void {
  currentStep = { ...currentStep, locator };
  emit('update:step', currentStep);
}

/*
Updates the selection while keeping exactly one selection field.
---
Inputs: A selection mode and its literal or variable value.
---
Output: A complete replacement draft with the opposite field removed.
*/
function updateSelection(mode: 'label' | 'value', selection: SelectionValue): void {
  const next = { ...currentStep, [mode]: selection };
  delete next[mode === 'value' ? 'label' : 'value'];
  currentStep = next;
  emit('update:step', currentStep);
}

/*
Changes the selection mode while retaining the current literal or reference.
---
Inputs: A Value or Label mode.
---
Output: A local selection update containing exactly one field.
*/
function changeMode(mode: 'label' | 'value'): void {
  updateSelection(mode, formSelection.value);
}

/*
Changes the literal or variable reference in the active selection field.
---
Inputs: A text value or Plan-variable reference.
---
Output: A local selection update for the active mode.
*/
function changeSelection(selection: SelectionValue): void {
  updateSelection(currentStep.value === undefined ? 'label' : 'value', selection);
}
</script>

<template>
  <InteractionTextPage
    :after="Array.isArray(props.step.after) ? props.step.after : []"
    :before="Array.isArray(props.step.before) ? props.step.before : []"
    :editing="props.editing"
    :index="props.index"
    :inherited-timeout="props.inheritedTimeout"
    kind="selectOption"
    :target-locator="targetLocator"
    :name="roleLocator.name"
    :plan-locale="props.planLocale"
    :role="roleLocator.role"
    :scroll-into-view="props.step.scrollIntoView !== false"
    :selection-mode="selectionMode"
    :text="formSelection"
    :timeout="props.step.timeout"
    :variables="props.variables"
    @save="emit('save', $event)"
    @update:after="emit('update:after', $event)"
    @update:before="emit('update:before', $event)"
    @update:locator="updateLocator"
    @update:target-locator="updateLocator"
    @update:scroll-into-view="emit('update:scroll-into-view', $event)"
    @update:selection-mode="changeMode"
    @update:text="changeSelection"
    @update:timeout="emit('update:timeout', $event)"
  />
</template>
