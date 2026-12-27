<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, watch, type ComputedRef } from 'vue';
import { editorFeatures } from '../../../modules/preferences/featurePreferenceService';
import { resolveHiddenVariable } from '../../../modules/preferences/hiddenVariableService';
import type { CaseDraft, VariableDefinitionDraft } from '../../../services/planDraftService';
import { findVariableCompletion } from '../../../services/tokenValueService';

type VariableContext = { locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown };
type TextInput = HTMLInputElement | HTMLTextAreaElement;
const props = defineProps<{ targetId: string; variables?: Record<string, VariableDefinitionDraft>; locale?: string; excludeProtected?: boolean }>();
const stepContext = inject<ComputedRef<VariableContext> | undefined>('stagehandHiddenVariableContext', undefined);
const caseContext = inject<ComputedRef<VariableContext> | undefined>('stagehandVariableContext', undefined);
let target: TextInput | undefined;
let pending: { original: string; value: string; caret: number } | undefined;
let revision = 0;
let bindingRevision = 0;
let disposed = false;

/*
Lists the available variable names in alphabetical order.
---
Inputs: The active variable scopes, feature preference, and field restrictions.
---
Output: Variable names eligible for completion.
*/
const names = computed(
  () => {
    if (!editorFeatures.value.variables) return [];
    const current = stepContext?.value ?? caseContext?.value;
    const variables = props.variables ?? current?.planVariables ?? {};
    const caseData = current?.caseDraft as (CaseDraft & { variables?: Record<string, unknown>; dataSets?: { default?: Record<string, unknown> } }) | undefined;
    const step = current?.step as { variables?: Record<string, unknown> } | undefined;
    const allNames = new Set([...Object.keys(variables), ...Object.keys(caseData?.variables ?? {}), ...Object.keys(caseData?.dataSets?.default ?? {}), ...Object.keys(step?.variables ?? {})]);
    return [...allNames].filter((name) => {
      if (/[{}]/.test(name)) return false;
      if (!props.excludeProtected) return true;
      return resolveHiddenVariable({ name, locale: props.locale ?? current?.locale ?? 'en-CA', planVariables: variables, ...(current?.caseDraft === undefined ? {} : { caseDraft: current.caseDraft }), ...(current?.step === undefined ? {} : { step: current.step }) }).kind === 'literal';
    }).sort((left, right) => left.localeCompare(right));
  }
);

/*
Removes an unaccepted suggestion and returns the caret to the typed text.
---
Inputs: The current field and any pending completion.
---
Output: The field contains only the user's entered text.
*/
function discardSuggestion(): void {
  if (target && pending && target.value === pending.value) {
    target.value = pending.original;
    target.setSelectionRange(pending.caret, pending.caret);
  }
  pending = undefined;
  revision += 1;
}

/*
Displays the first matching token remainder as selected text after input.
---
Inputs: The current input event and configured variable names.
---
Output: A selected suggestion without applying it to the form model.
*/
async function suggest(event: Event): Promise<void> {
  const input = event.currentTarget;
  if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) || (event instanceof InputEvent && event.isComposing)) return;
  const value = input.value;
  const caret = input.selectionStart;
  const end = input.selectionEnd;
  const currentRevision = ++revision;
  pending = undefined;
  if (caret === null || end !== caret) return;
  const completion = findVariableCompletion(value, caret, names.value);
  if (!completion) return;
  await nextTick();
  if (currentRevision !== revision || target !== input || input.value !== value || document.activeElement !== input) return;
  const suggested = `${value.slice(0, caret)}${completion}${value.slice(caret)}`;
  input.value = suggested;
  input.setSelectionRange(caret, caret + completion.length);
  pending = { original: value, value: suggested, caret };
}

/*
Accepts a suggestion on Enter or removes it before ordinary editing.
---
Inputs: A key press in the target field and any pending completion.
---
Output: An accepted token or normal editing without unaccepted text.
*/
function handleKeydown(event: Event): void {
  if (!(event instanceof KeyboardEvent) || !pending || !target || target.value !== pending.value) return;
  if (event.key === 'Enter' && !event.isComposing) {
    const end = pending.caret + (pending.value.length - pending.original.length);
    pending = undefined;
    revision += 1;
    event.preventDefault();
    event.stopPropagation();
    target.setSelectionRange(end, end);
    target.dispatchEvent(new Event('input', { bubbles: true }));
  } else if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Tab', 'Escape'].includes(event.key)) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
    }
    discardSuggestion();
  }
}

/*
Connects completion handlers to the current editable field.
---
Inputs: The target field ID and feature preference.
---
Output: Handlers attached to the current field only.
*/
async function bindTarget(): Promise<void> {
  const currentBinding = ++bindingRevision;
  if (target) {
    discardSuggestion();
    target.removeEventListener('input', suggest);
    target.removeEventListener('keydown', handleKeydown, true);
    target.removeEventListener('blur', discardSuggestion, true);
    target.removeEventListener('pointerdown', discardSuggestion, true);
  }
  await nextTick();
  if (disposed || currentBinding !== bindingRevision) return;
  const element = document.getElementById(props.targetId);
  target = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element : undefined;
  target?.addEventListener('input', suggest);
  target?.addEventListener('keydown', handleKeydown, true);
  target?.addEventListener('blur', discardSuggestion, true);
  target?.addEventListener('pointerdown', discardSuggestion, true);
}

onMounted(bindTarget);
watch(() => [props.targetId, editorFeatures.value.variables], bindTarget);
onBeforeUnmount(() => {
  disposed = true;
  bindingRevision += 1;
  discardSuggestion();
  target?.removeEventListener('input', suggest);
  target?.removeEventListener('keydown', handleKeydown, true);
  target?.removeEventListener('blur', discardSuggestion, true);
  target?.removeEventListener('pointerdown', discardSuggestion, true);
  target = undefined;
});
</script>

<template>
</template>
