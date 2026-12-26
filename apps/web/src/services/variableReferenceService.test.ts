import { describe, expect, it } from 'vitest';
import { createEmptyEditorDraft } from './planDraftService';
import { findVariableCaseUsages, findVariableReferences, findVariableRenameConflicts, findVariableStepUsages, renameVariableReferences } from './variableReferenceService';

describe('plan variable reference protection', () => {
  it('finds distinct Cases using a Plan variable directly or through shared Steps', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' } };
    bundle.plan.cases = [{ path: 'direct.json' }, { path: 'shared.json' }, { path: 'shadowed.json' }, { path: 'missing.json' }];
    bundle.plan.sharedSteps = { common: [{ action: 'type', text: { var: 'input' } }] };
    bundle.cases['direct.json'] = { id: 'direct', name: 'Direct Case', version: 1, steps: [{ action: 'type', text: { var: 'input' } }, { action: 'fill', value: { var: 'input' } }] };
    bundle.cases['shared.json'] = { id: 'shared', version: 1, steps: [{ action: 'sharedSteps', id: 'common' }, { action: 'sharedSteps', id: 'common' }] };
    bundle.cases['shadowed.json'] = { id: 'shadowed', version: 1, variables: { input: { default: 'case' } }, steps: [{ action: 'sharedSteps', id: 'common' }] };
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
    bundle.cases['case.json'] = { id: 'example', version: 1, dataSets: { default: { input: { default: 'data' } } }, steps: [{ action: 'type', text: { var: 'input' } }] };
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    bundle.cases['case.json']!.dataSets = { other: { input: { default: 'data' } } };
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
    bundle.cases['case.json']!.steps = [{ action: 'type', variables: { input: { default: 'step' } }, text: { var: 'input' } }, { action: 'click', description: { var: 'input' } }];
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
  });

  it('uses the active locale and does not revive overrides hidden by a variable default', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.variables = { input: { default: 'value' }, other: { default: 'other' } };
    bundle.plan.defaults.locale = 'fr-CA';
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.cases['case.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', expected: { default: 'literal', locales: { 'fr-CA': { var: 'input' } } } }] };
    expect(findVariableCaseUsages(bundle, 'input')).toHaveLength(1);
    bundle.plan.defaults.locale = 'en-CA';
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    bundle.cases['case.json']!.steps = [{ action: 'assertValue', associatedLabel: { default: { var: 'other' }, locales: { 'en-CA': { var: 'input' } } } }];
    expect(findVariableCaseUsages(bundle, 'input')).toEqual([]);
    expect(findVariableCaseUsages(bundle, 'other')).toHaveLength(1);
  });
  it('counts each matching Case step once and retains its navigation indexes', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.plan.sharedSteps = { shared: [{ action: 'type', text: { var: 'input' } }] };
    bundle.cases['case.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', expected: { default: { var: 'input' }, locales: { 'fr-CA': { var: 'input' } } } }, { action: 'type', text: { var: 'other' } }] };
    expect(findVariableStepUsages(bundle, 'input')).toEqual([{ action: 'assertText', caseIndex: 0, caseName: 'example', stepIndex: 0 }]);
    expect(findVariableStepUsages(bundle, 'missing')).toEqual([]);
  });

  it('finds and independently rewrites case and shared-step references', () => {
    const bundle = createEmptyEditorDraft('sample');
    bundle.plan.sharedSteps = { shared: [{ action: 'type', text: { var: 'input' } }] };
    bundle.cases['cases/example.json'] = { id: 'example', version: 1, steps: [{ action: 'assertText', expected: { default: { var: 'input' }, locales: { 'fr-CA': { var: 'input' } } } }] };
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
    bundle.cases['case.json'] = { id: 'case', version: 1, variables: { renamed: { default: 'other' } }, steps: [{ action: 'type', variables: { input: { default: 'local' } }, text: { var: 'input' } }] } as typeof bundle.cases[string];
    expect(findVariableRenameConflicts(bundle, 'input', 'renamed')).toEqual([
      { document: 'case.json', path: '/variables' },
      { document: 'case.json', path: '/steps/0/variables' },
    ]);
  });
});
