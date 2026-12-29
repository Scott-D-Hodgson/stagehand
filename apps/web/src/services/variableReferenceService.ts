import type { EditorBundleDraft } from './planDraftService';
import { parseVariableTemplate } from '@stagehand/plan-schema';

export interface VariableReferenceLocation {
  document: string;
  path: string;
}

export interface VariableStepUsage {
  caseIndex: number;
  caseName: string;
  stepIndex: number;
  action: string;
}

export interface VariableCaseUsage {
  caseIndex: number;
  caseName: string;
  steps: unknown[];
}

/*
Finds shared groups whose effective Step fields use a Plan variable.
---
Inputs: A bundle and case-sensitive Plan variable name.
---
Output: Shared-group identifiers in alphabetical order.
*/
export function findVariableSharedGroupUsages(bundle: EditorBundleDraft, name: string): string[] {
  if (!Object.hasOwn(bundle.plan.variables ?? {}, name)) return [];
  return Object.entries(bundle.plan.sharedSteps ?? {})
    .filter(([, steps]) => steps.some((step) => stepUsesPlanVariable(step, name, bundle.plan.defaults.locale)))
    .map(([id]) => id)
    .sort((left, right) => left.localeCompare(right));
}

/*
Finds Cases whose default execution configuration uses a Plan variable.
---
Inputs: A bundle and case-sensitive Plan variable name.
---
Output: Ordered Case locations, once per referenced Case.
*/
export function findVariableCaseUsages(bundle: EditorBundleDraft, name: string): VariableCaseUsage[] {
  if (!Object.hasOwn(bundle.plan.variables ?? {}, name)) {
    return [];
  }
  return bundle.plan.cases.flatMap((reference, caseIndex) => {
    const caseDraft = bundle.cases[reference.path];
    if (caseDraft === undefined || Object.hasOwn(caseDraft.variables ?? {}, name) || Object.hasOwn(caseDraft.dataSets?.default ?? {}, name)) {
      return [];
    }
    const steps = caseDraft.steps.flatMap((step) => {
      if (step !== null && typeof step === 'object' && 'action' in step && step.action === 'sharedSteps') {
        return 'id' in step && typeof step.id === 'string' ? bundle.plan.sharedSteps?.[step.id] ?? [] : [];
      }
      return [step];
    });
    return steps.some((step) => stepUsesPlanVariable(step, name, bundle.plan.defaults.locale))
      ? [{ caseIndex, caseName: caseDraft.name || caseDraft.id, steps: caseDraft.steps }]
      : [];
  });
}

/*
Checks the executable fields of one Step for a Plan-variable reference.
---
Inputs: A Step, variable name, and Plan locale.
---
Output: Whether its effective fields reference the Plan variable.
*/
function stepUsesPlanVariable(step: unknown, name: string, locale: string): boolean {
  if (step === null || typeof step !== 'object' || Array.isArray(step)) {
    return false;
  }
  const item = step as Record<string, unknown>;
  if (item.variables !== null && typeof item.variables === 'object' && Object.hasOwn(item.variables, name)) {
    return false;
  }
  const locatorUsesVariable = (value: unknown): boolean => value !== null && typeof value === 'object' && ['css', 'xpath', 'name', 'label', 'innerText'].some((field) => isNamedReference((value as Record<string, unknown>)[field], name));
  if (locatorUsesVariable(item.locator) || ['before', 'after'].some((position) => Array.isArray(item[position]) && (item[position] as unknown[]).some((wait) => wait !== null && typeof wait === 'object' && 'waitFor' in wait && locatorUsesVariable(wait.waitFor)))) {
    return true;
  }
  const fields = item.action === 'navigate' ? ['url'] : item.action === 'type' ? ['text'] : item.action === 'fill' ? ['value'] : item.action === 'selectOption' ? ['value', 'label'] : [];
  if (fields.some((field) => isNamedReference(item[field], name))) {
    return true;
  }
  if (!['assertText', 'assertHtml', 'assertValue'].includes(String(item.action))) {
    return false;
  }
  return ['expected', 'associatedLabel'].some((field) => {
    const expected = item[field];
    if (expected === null || typeof expected !== 'object' || Array.isArray(expected)) {
      return false;
    }
    const values = expected as Record<string, unknown>;
    if (values.locales === null || typeof values.locales !== 'object' || Array.isArray(values.locales)) {
      return isNamedReference(values.default, name);
    }
    try {
      const canonical = Intl.getCanonicalLocales(locale)[0];
      const override = Object.entries(values.locales).find(([key]) => Intl.getCanonicalLocales(key)[0] === canonical);
      return isNamedReference(override === undefined ? values.default : override[1], name);
    } catch {
      return false;
    }
  });
}

/*
Recognises a token reference to the requested variable.
---
Inputs: A candidate value and variable name.
---
Output: Whether the value is the matching reference.
*/
function isNamedReference(value: unknown, name: string): boolean {
  if (typeof value === 'string') {
    const parsed = parseVariableTemplate(value);
    return parsed.valid && parsed.parts.some((part) => part.kind === 'variable' && part.name === name);
  }
  return false;
}

/*
Identifies supported token-bearing Step fields by their JSON path.
---
Inputs: A path inside a Case or shared-step group.
---
Output: Whether that field is prepared as a token template.
*/
function isTokenField(path: string): boolean {
  return /\/(?:locator|waitFor)\/(?:css|xpath|name|label|innerText)$/.test(path)
    || /\/(?:url|text|value|label)$/.test(path) && !/\/variables\//.test(path)
    || /\/(?:expected|associatedLabel)\/(?:default|locales\/[^/]+)$/.test(path);
}

/*
Finds token names in supported fields of an authored Step or Case fragment.
---
Inputs: A Step or Case fragment.
---
Output: Distinct case-sensitive variable names referenced by tokens.
*/
export function findTokenReferenceNames(value: unknown): string[] {
  const names = new Set<string>();
  /*
  Collects tokens from supported nested fields.
  ---
  Inputs: A nested value and its JSON path.
  ---
  Output: Token names added to the result set.
  */
  function visit(current: unknown, path: string): void {
    if (typeof current === 'string' && isTokenField(path)) {
      const result = parseVariableTemplate(current);
      if (result.valid) result.parts.forEach((part) => { if (part.kind === 'variable') names.add(part.name); });
    } else if (Array.isArray(current)) {
      current.forEach((item, index) => visit(item, `${path}/${index}`));
    } else if (current !== null && typeof current === 'object') {
      Object.entries(current).forEach(([key, item]) => visit(item, `${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`));
    }
  }
  visit(value, '');
  return [...names];
}

/*
Finds distinct Case steps containing a matching variable reference.
---
Inputs: A bundle and case-sensitive variable name.
---
Output: Ordered Case and Step locations, counted once per Step.
*/
export function findVariableStepUsages(bundle: EditorBundleDraft, name: string): VariableStepUsage[] {
  const references = findVariableReferences(bundle, name);
  return bundle.plan.cases.flatMap((reference, caseIndex) => {
    const caseDraft = bundle.cases[reference.path];
    if (caseDraft === undefined) {
      return [];
    }
    return caseDraft.steps.flatMap((step, stepIndex) => {
      const prefix = `/steps/${stepIndex}/`;
      if (!references.some((item) => item.document === reference.path && item.path.startsWith(prefix))) {
        return [];
      }
      const action = typeof step === 'object' && step !== null && 'action' in step && typeof step.action === 'string' ? step.action : '';
      return [{ action, caseIndex, caseName: caseDraft.id, stepIndex }];
    });
  });
}

/*
Finds variable tokens throughout the supported bundle fields.
---
Inputs: An editor bundle and a case-sensitive variable name.
---
Output: Document names and JSON paths containing matching references.
*/
export function findVariableReferences(bundle: EditorBundleDraft, name: string): VariableReferenceLocation[] {
  const locations: VariableReferenceLocation[] = [];

  /*
  Collects matching reference paths from one nested document value.
  ---
  Inputs: A value, document name, and JSON path.
  ---
  Output: Matching locations appended to the result.
  */
  function visit(value: unknown, document: string, path: string): void {
    if (typeof value === 'string' && isTokenField(path) && isNamedReference(value, name)) {
      locations.push({ document, path });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, document, `${path}/${index}`));
      return;
    }
    if (value === null || typeof value !== 'object') {
      return;
    }
    const object = value as Record<string, unknown>;
    for (const [key, nested] of Object.entries(object)) {
      visit(nested, document, `${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`);
    }
  }
  visit(bundle.plan.sharedSteps, 'plan.json', '/sharedSteps');
  for (const [path, caseDraft] of Object.entries(bundle.cases)) {
    visit(caseDraft, path, '');
  }
  return locations;
}

/*
Finds narrower definitions that make an automatic Plan rename ambiguous.
---
Inputs: An editor bundle and the old and new variable names.
---
Output: Case and step paths containing potentially conflicting definitions.
*/
export function findVariableRenameConflicts(bundle: EditorBundleDraft, oldName: string, newName: string): VariableReferenceLocation[] {
  const locations: VariableReferenceLocation[] = [];
  if (/[{}]/.test(newName)) {
    locations.push(...findVariableReferences(bundle, oldName).filter((item) => isTokenField(item.path)));
  }

  /*
  Collects potentially conflicting narrower variable definitions.
  ---
  Inputs: A value, document name, and JSON path.
  ---
  Output: Conflicting definition locations appended to the result.
  */
  function visit(value: unknown, document: string, path: string): void {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, document, `${path}/${index}`));
      return;
    }
    if (value === null || typeof value !== 'object') {
      return;
    }
    const object = value as Record<string, unknown>;
    for (const [key, nested] of Object.entries(object)) {
      const nextPath = `${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
      if ((key === 'variables' || path.endsWith('/dataSets')) && nested !== null && typeof nested === 'object' && !Array.isArray(nested)) {
        if (Object.hasOwn(nested, oldName) || Object.hasOwn(nested, newName)) {
          locations.push({ document, path: nextPath });
        }
      }
      visit(nested, document, nextPath);
    }
  }
  for (const [path, caseDraft] of Object.entries(bundle.cases)) {
    visit(caseDraft, path, '');
  }
  return locations;
}

/*
Rewrites matching variable tokens without mutating the source value.
---
Inputs: A JSON-like value and the old and new variable names.
---
Output: A detached value containing renamed references.
*/
export function renameVariableReferences(value: unknown, oldName: string, newName: string): unknown {
  /*
  Rewrites token references only in supported Step fields.
  ---
  Inputs: A nested value and its current JSON path.
  ---
  Output: A detached value with references renamed.
  */
  function visit(current: unknown, path: string): unknown {
    if (typeof current === 'string' && isTokenField(path)) {
      const parsed = parseVariableTemplate(current);
      if (!parsed.valid) {
        return current;
      }
      const matches = parsed.parts.filter((part) => part.kind === 'variable' && part.name === oldName);
      let result = current;
      for (const part of matches.reverse()) {
        if (part.kind === 'variable') {
          result = `${result.slice(0, part.offset)}{{${newName}}}${result.slice(part.offset + part.name.length + 4)}`;
        }
      }
      return result;
    }
    if (Array.isArray(current)) {
      return current.map((item, index) => visit(item, `${path}/${index}`));
    }
    if (current === null || typeof current !== 'object') {
      return current;
    }
    const object = current as Record<string, unknown>;
    return Object.fromEntries(Object.entries(object).map(([key, nested]) => [key, visit(nested, `${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`)]));
  }
  return visit(value, '');
}
