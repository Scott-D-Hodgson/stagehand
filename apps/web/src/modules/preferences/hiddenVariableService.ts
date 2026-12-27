import { parseVariableTemplate, resolveVariable, type VariableDefinition } from '@stagehand/plan-schema';
import type { CaseDraft, VariableDefinitionDraft } from '../../services/planDraftService';
import { localDate } from '../../services/dateVariableService';
import { findActiveLocaleValue } from './hiddenLocaleService';

export type HiddenVariablePreview = { kind: 'literal'; value: string; locale?: string } | { kind: 'runtime' } | { kind: 'missing' };
export type VariablePreviewPart = { kind: 'text'; value: string } | { kind: 'variable'; name: string; value: string; locale?: string };
type PreviewOptions = { text: string; context?: { locale: string; planVariables: Record<string, VariableDefinitionDraft>; caseDraft?: CaseDraft; step?: unknown }; redacted: string; unavailable: (name: string) => string };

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
  const definition = result.source === 'step' ? step?.variables?.[options.name] : result.source === 'dataSet' ? caseData?.dataSets?.default?.[options.name] : result.source === 'case' ? caseData?.variables?.[options.name] : options.planVariables[options.name];
  const locale = findActiveLocaleValue(Object.keys(definition?.locales ?? {}).map((item) => ({ locale: item, value: item })), options.locale);
  return { kind: 'literal', value: String(result.value), ...(locale === undefined ? {} : { locale }) };
}

/*
Previews each token without reading or displaying environment values.
---
Inputs: The authored text, effective variable scopes, and display messages.
---
Output: Literal and named variable segments with protected values redacted.
*/
export function previewVariableTemplateParts(options: PreviewOptions): VariablePreviewPart[] {
  const parsed = parseVariableTemplate(options.text);
  if (!parsed.valid) return [{ kind: 'text', value: options.text }];
  return parsed.parts.map((part) => {
    if (part.kind === 'text') return part;
    if (options.context === undefined) return { kind: 'variable', name: part.name, value: options.unavailable(part.name) };
    const result = resolveHiddenVariable({ ...options.context, name: part.name });
    return { kind: 'variable', name: part.name, value: result.kind === 'literal' ? result.value : result.kind === 'runtime' ? options.redacted : options.unavailable(part.name), ...(result.kind === 'literal' && result.locale !== undefined ? { locale: result.locale } : {}) };
  });
}

/*
Combines a safe variable preview into plain text.
---
Inputs: The authored text, effective variable scopes, and display messages.
---
Output: Locale-aware text with protected values redacted.
*/
export function previewVariableTemplate(options: PreviewOptions): string {
  return previewVariableTemplateParts(options).map((part) => part.value).join('');
}
