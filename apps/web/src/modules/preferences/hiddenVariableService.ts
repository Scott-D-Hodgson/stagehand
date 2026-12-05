import { resolveVariable, type VariableDefinition } from '@stagehand/plan-schema';
import type { CaseDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import { localDate } from '../../services/dateVariableService';

export type HiddenVariablePreview = { kind: 'literal'; value: string } | { kind: 'runtime' } | { kind: 'missing' };

/*
Finds the effective hidden variable value without resolving environment secrets.
---
Inputs: The variable name, configured locale, and active plan/case/step scopes.
---
Output: A literal preview, a runtime-only marker, or an unavailable marker.
*/
export function resolveHiddenVariable(options: { name: string; locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown }): HiddenVariablePreview {
  const caseData = options.caseDraft as (CaseDraft & { variables?: Record<string, VariableDefinition>; dataSets?: { default?: Record<string, VariableDefinition> } }) | undefined;
  const step = options.step as { variables?: Record<string, VariableDefinition> } | undefined;
  const result = resolveVariable({ name: options.name, locale: options.locale, today: localDate(), planVariables: options.planVariables as Record<string, VariableDefinition>, caseVariables: caseData?.variables, dataSetVariables: caseData?.dataSets?.default, stepVariables: step?.variables });
  if (!result.resolved) {
    return { kind: 'missing' };
  }
  if (typeof result.value === 'object') {
    return { kind: 'runtime' };
  }
  return { kind: 'literal', value: String(result.value) };
}
