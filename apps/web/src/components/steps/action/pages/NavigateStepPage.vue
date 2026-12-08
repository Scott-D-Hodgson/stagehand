<script setup lang="ts">
import { computed, watch } from 'vue';
import type { VariableDefinitionDraft } from '../../../../services/planDraftService';
import InteractionTextPage from './InteractionTextPage.vue';
import type { NavigateStepDraft } from '../models/navigateStepDraft';

const props = defineProps<{ editing: boolean; index: number; inheritedTimeout: number; planLocale: string; step: NavigateStepDraft; variables: Record<string, VariableDefinitionDraft> }>();
const emit = defineEmits<{ 'update:after': [items: unknown[]]; 'update:before': [items: unknown[]]; 'update:step': [step: NavigateStepDraft]; 'update:timeout': [timeout: number | string]; save: [defaultPanel?: boolean] }>();
let currentStep = props.step;
watch(() => props.step, (step) => { currentStep = step; }, { flush: 'sync' });

/*
Updates the local Navigate draft while preserving fields outside the form.
---
Inputs: The changed protocol or address.
---
Output: A complete replacement draft for the parent to apply later.
*/
function updateStep(fields: { protocol?: 'http://' | 'https://'; url?: string | { var: string } }): void {
  currentStep = { ...currentStep, ...fields };
  emit('update:step', currentStep);
}

/*
Reads a Navigate address while retaining incomplete data in the original draft.
---
Inputs: The selected Navigate Step draft.
---
Output: A literal or variable reference that can be displayed in the form.
*/
const formUrl = computed(
  () => {
    const value = props.step.url;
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
    kind="navigate"
    name=""
    :plan-locale="props.planLocale"
    :protocol="props.step.protocol === 'http://' ? 'http://' : 'https://'"
    role=""
    :scroll-into-view="true"
    :text="formUrl"
    :timeout="props.step.timeout"
    :variables="props.variables"
    @save="emit('save', $event)"
    @update:after="emit('update:after', $event)"
    @update:before="emit('update:before', $event)"
    @update:text="updateStep({ url: $event })"
    @update:protocol="updateStep({ protocol: $event })"
    @update:timeout="emit('update:timeout', $event)"
  />
</template>
