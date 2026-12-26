import type { EditorBundleDraft } from './planDraftService';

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
    if (isNamedReference(values.default, name)) {
      return true;
    }
    if (values.default !== null && typeof values.default === 'object' && 'var' in values.default) {
      return false;
    }
    if (values.locales === null || typeof values.locales !== 'object' || Array.isArray(values.locales)) {
      return false;
    }
    try {
      const canonical = Intl.getCanonicalLocales(locale)[0];
      return Object.entries(values.locales).some(([key, value]) => Intl.getCanonicalLocales(key)[0] === canonical && isNamedReference(value, name));
    } catch {
      return false;
    }
  });
}

/*
Recognises a whole-field reference to the requested variable.
---
Inputs: A candidate value and variable name.
---
Output: Whether the value is the matching reference.
*/
function isNamedReference(value: unknown, name: string): boolean {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 1 && 'var' in value && value.var === name;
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
Finds exact variable-reference objects throughout the preserved bundle.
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
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, document, `${path}/${index}`));
      return;
    }
    if (value === null || typeof value !== 'object') {
      return;
    }
    const object = value as Record<string, unknown>;
    if (Object.keys(object).length === 1 && object.var === name) {
      locations.push({ document, path });
      return;
    }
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
Rewrites exact matching reference objects without mutating the source value.
---
Inputs: A JSON-like value and the old and new variable names.
---
Output: A detached value containing renamed references.
*/
export function renameVariableReferences(value: unknown, oldName: string, newName: string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => renameVariableReferences(item, oldName, newName));
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  const object = value as Record<string, unknown>;
  if (Object.keys(object).length === 1 && object.var === oldName) {
    return { var: newName };
  }
  return Object.fromEntries(Object.entries(object).map(([key, nested]) => [key, renameVariableReferences(nested, oldName, newName)]));
}
