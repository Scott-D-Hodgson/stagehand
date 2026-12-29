import { describe, expect, it } from 'vitest';
import { createEmptyEditorDraft } from './planDraftService';
import { findVariableCaseUsages, findVariableReferences, findVariableRenameConflicts, findVariableSharedGroupUsages, findVariableStepUsages, renameVariableReferences } from './variableReferenceService';

describe('plan variable reference protection', () => {
  it('finds matching shared groups using the active locale and Step scope', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' } };
    bundle.plan.defaults.locale = 'fr-CA';
    bundle.plan.sharedSteps = {
      locale: [{ action: 'assertText', expected: { default: '{{input}}', locales: { 'fr-CA': 'Bonjour' } } }],
      direct: [{ action: 'type', text: '{{input}}' }],
      shadowed: [{ action: 'type', variables: { input: { default: 'local' } }, text: '{{input}}' }],
    };
    expect(findVariableSharedGroupUsages(bundle, 'input')).toEqual(['direct']);
    bundle.plan.defaults.locale = 'en-CA';
    expect(findVariableSharedGroupUsages(bundle, 'input')).toEqual(['direct', 'locale']);
    expect(findVariableSharedGroupUsages(bundle, 'missing')).toEqual([]);
  });
  it('tracks and renames tokens in Step fields while preserving escaped tokens and ordinary text', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'literal {{input}}' } };
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.plan.sharedSteps = { shared: [{ action: 'click', name: 'Click', locator: { label: 'Open {{input}}' } }] };
    bundle.cases['case.json'] = { id: 'example', version: 1, steps: [{ action: 'fill', name: 'Fill', description: 'Keep {{input}}', locator: { css: '[data-name="{{input}}"]' }, value: '{{input}} / {{{{input}}}} / {{input}}', before: [{ waitFor: { label: '{{input}}' } }] }] };
    expect(findVariableReferences(bundle, 'input').map((item) => item.path)).toEqual(['/sharedSteps/shared/0/locator/label', '/steps/0/locator/css', '/steps/0/value', '/steps/0/before/0/waitFor/label']);
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
    expect(findVariableRenameConflicts(bundle, 'input', 'bad{name}').length).toBeGreaterThan(0);
    const rewritten = renameVariableReferences(bundle, 'input', 'new') as typeof bundle;
    const step = rewritten.cases['case.json']!.steps[0] as { description: string; value: string };
    expect(step.value).toBe('{{new}} / {{{{input}}}} / {{new}}');
    expect(step.description).toBe('Keep {{input}}');
    expect(rewritten.plan.variables!.input!.default).toBe('literal {{input}}');
    expect(findVariableReferences(rewritten, 'input')).toEqual([]);
  });

  it('counts tokenized assertion references for the active locale only', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' } };
    bundle.plan.defaults.locale = 'fr-CA';
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.cases['case.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', name: 'Assert text', expected: { default: '{{input}}', locales: { 'fr-CA': 'Bonjour' } } }] };
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    bundle.plan.defaults.locale = 'en-CA';
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
  });
  it('finds distinct Cases using a Plan variable directly or through shared Steps', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' } };
    bundle.plan.cases = [{ path: 'direct.json' }, { path: 'shared.json' }, { path: 'shadowed.json' }, { path: 'missing.json' }];
    bundle.plan.sharedSteps = { common: [{ action: 'type', name: 'Type', text: '{{input}}' }] };
    bundle.cases['direct.json'] = { id: 'direct', name: 'Direct Case', version: 1, steps: [{ action: 'type', name: 'Type', text: '{{input}}' }, { action: 'fill', name: 'Fill', value: '{{input}}' }] };
    bundle.cases['shared.json'] = { id: 'shared', version: 1, steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'common' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'common' }] };
    bundle.cases['shadowed.json'] = { id: 'shadowed', version: 1, variables: { input: { default: 'case' } }, steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'common' }] };
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([
      { caseIndex: 0, caseName: 'Direct Case', steps: bundle.cases['direct.json']!.steps },
      { caseIndex: 1, caseName: 'shared', steps: bundle.cases['shared.json']!.steps },
    ]);
    expect(findVariableCaseUsages(bundle, 'missing')).toEqual([]);
  });

  it('honours Step and default data-set scopes and checks executable fields only', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' } };
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.cases['case.json'] = { id: 'example', version: 1, dataSets: { default: { input: { default: 'data' } } }, steps: [{ action: 'type', name: 'Type', text: '{{input}}' }] };
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    bundle.cases['case.json']!.dataSets = { other: { input: { default: 'data' } } };
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
    bundle.cases['case.json']!.steps = [{ action: 'type', name: 'Type', variables: { input: { default: 'step' } }, text: '{{input}}' }, { action: 'click', name: 'Click', description: '{{input}}' }];
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
  });

  it('uses the active locale for assertion tokens', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' }, other: { default: 'other' } };
    bundle.plan.defaults.locale = 'fr-CA';
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.cases['case.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', name: 'Assert text', expected: { default: 'literal', locales: { 'fr-CA': '{{input}}' } } }] };
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
    bundle.plan.defaults.locale = 'en-CA';
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    bundle.cases['case.json']!.steps = [{ action: 'assertValue', name: 'Assert value', associatedLabel: { default: '{{other}}', locales: { 'en-CA': '{{input}}' } } }];
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
    expect(findVariableCaseUsages(bundle, 'other')).toEqual([]);
    bundle.plan.defaults.locale = 'fr-CA';
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    expect(findVariableCaseUsages(bundle, 'other')).toHaveLength(1);
  });
  it('counts each matching Case step once and retains its navigation indexes', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.plan.sharedSteps = { shared: [{ action: 'type', name: 'Type', text: '{{input}}' }] };
    bundle.cases['case.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', name: 'Assert text', expected: { default: '{{input}}', locales: { 'fr-CA': '{{input}}' } } }, { action: 'type', name: 'Type', text: '{{other}}' }] };
    expect(findVariableStepUsages(bundle, 'input')).toEqual([{ action: 'assertText', caseIndex: 0, caseName: 'example', stepIndex: 0 }]);
    expect(findVariableStepUsages(bundle, 'missing')).toEqual([]);
  });

  it('finds and independently rewrites case and shared-step references', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.sharedSteps = { shared: [{ action: 'type', name: 'Type', text: '{{input}}' }] };
    bundle.cases['cases/example.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', name: 'Assert text', expected: { default: '{{input}}', locales: { 'fr-CA': '{{input}}' } } }] };
    expect(findVariableReferences(bundle, 'input')).toEqual([
      { document: 'plan.json', path: '/sharedSteps/shared/0/text' },
      { document: 'cases/example.json', path: '/steps/0/expected/default' },
      { document: 'cases/example.json', path: '/steps/0/expected/locales/fr-CA' },
    ]);
    const rewritten = renameVariableReferences(bundle, 'input', 'renamed') as typeof bundle;
    expect(findVariableReferences(rewritten, 'input')).toEqual([]);
    expect(findVariableReferences(rewritten, 'renamed')).toHaveLength(3);
    expect(findVariableReferences(bundle, 'input')).toHaveLength(3);
  });

  it('detects narrower variables that could alter resolution on rename', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.cases['case.json'] = { id: 'case', version: 1, variables: { renamed: { default: 'other' } }, steps: [{ action: 'type', name: 'Type', variables: { input: { default: 'local' } }, text: '{{input}}' }] } as typeof bundle.cases[string];
    expect(findVariableRenameConflicts(bundle, 'input', 'renamed')).toEqual([
      { document: 'case.json', path: '/variables' },
      { document: 'case.json', path: '/steps/0/variables' },
    ]);
  });
});
