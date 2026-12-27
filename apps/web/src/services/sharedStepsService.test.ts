import { describe, expect, it } from 'vitest';
import { createEmptyEditorDraft } from './planDraftService';
import { createSharedSteps, findSharedStepsCaseUsages, findSharedStepsReferences, removeSharedSteps, renameSharedSteps, updateSharedSteps } from './sharedStepsService';

describe('shared-step Case matches', () => {
  it('finds each referenced Case once in Plan order and ignores unrelated documents', () => {
    const bundle = createEmptyEditorDraft('example');
    bundle.plan.cases = [{ path: 'one.json' }, { path: 'missing.json' }, { path: 'two.json' }, { path: 'one.json' }, { path: 'other.json' }];
    bundle.cases = {
      'one.json': { version: 1, id: 'one', name: 'First Case', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] },
      'two.json': { version: 1, id: 'two', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] },
      'other.json': { version: 1, id: 'other', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'Login' }, { action: 'click', name: 'Click', id: 'login' }, { action: 'sharedSteps' }] },
      'unreferenced.json': { version: 1, id: 'unreferenced', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] },
    };
    expect(findSharedStepsCaseUsages(bundle, 'login')).toEqual([
      { caseIndex: 0, caseName: 'First Case', steps: bundle.cases['one.json']!.steps },
      { caseIndex: 2, caseName: 'two', steps: bundle.cases['two.json']!.steps },
    ]);
    expect(findSharedStepsCaseUsages(bundle, 'unused')).toEqual([]);
  });

  it('reflects Case changes and group renames', () => {
    const bundle = createEmptyEditorDraft('example');
    bundle.plan.cases = [{ path: 'case.json' }];
    bundle.plan.sharedSteps = { login: [] };
    bundle.cases['case.json'] = { version: 1, id: 'case', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] };
    const renamed = renameSharedSteps(bundle, 'login', 'sign-in')!;
    expect(findSharedStepsCaseUsages(renamed, 'login')).toEqual([]);
    expect(findSharedStepsCaseUsages(renamed, 'sign-in')).toHaveLength(1);
    renamed.cases['case.json']!.steps = [];
    expect(findSharedStepsCaseUsages(renamed, 'sign-in')).toEqual([]);
  });
});

describe('shared-step group creation', () => {
  it('creates an empty group without changing the original plan or existing groups', () => {
    const plan = createEmptyEditorDraft('example').plan;
    plan.sharedSteps = { existing: [{ action: 'click' }] };
    const updated = createSharedSteps(plan, ' sign-in ');
    expect(updated?.sharedSteps).toEqual({ existing: [{ action: 'click' }], 'sign-in': [] });
    expect(plan.sharedSteps).toEqual({ existing: [{ action: 'click' }] });
  });

  it('rejects blank and duplicate names without overwriting their steps', () => {
    const plan = createEmptyEditorDraft('example').plan;
    plan.sharedSteps = { existing: [{ action: 'click' }] };
    expect(createSharedSteps(plan, '  ')).toBeUndefined();
    expect(createSharedSteps(plan, ' existing ')).toBeUndefined();
    expect(plan.sharedSteps.existing).toEqual([{ action: 'click' }]);
  });

  it('updates only an existing group and rejects nested shared-step calls', () => {
    const plan = createEmptyEditorDraft('example').plan;
    plan.sharedSteps = { first: [], other: [{ action: 'click', name: 'Click', locator: { role: 'button' } }] };
    const steps = [{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }];
    const updated = updateSharedSteps(plan, 'first', steps);
    expect(updated?.sharedSteps).toEqual({ first: steps, other: plan.sharedSteps.other });
    expect(plan.sharedSteps.first).toEqual([]);
    expect(updateSharedSteps(plan, 'missing', steps)).toBeUndefined();
    expect(updateSharedSteps(plan, 'first', [{ action: 'sharedSteps', name: 'Shared Steps', id: 'other' }])).toBeUndefined();
  });
});

describe('shared-step group dependency management', () => {
  it('renames a group and every exact reference without mutating the original bundle', () => {
    const bundle = createEmptyEditorDraft('example');
    bundle.plan.sharedSteps = { login: [{ action: 'click', name: 'Click', locator: { role: 'button' } }], other: [] };
    bundle.plan.sharedStepsDescriptions = { login: 'Sign in', other: 'Other steps' };
    bundle.cases = {
      'cases/one.json': { version: 1, id: 'one', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'other' }] },
      'cases/two.json': { version: 1, id: 'two', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] },
    };
    const updated = renameSharedSteps(bundle, 'login', ' sign-in ');
    expect(updated?.plan.sharedSteps?.['sign-in']).toEqual(bundle.plan.sharedSteps.login);
    expect(updated?.plan.sharedSteps?.login).toBeUndefined();
    expect(updated?.plan.sharedStepsDescriptions).toEqual({ 'sign-in': 'Sign in', other: 'Other steps' });
    expect(bundle.plan.sharedStepsDescriptions).toEqual({ login: 'Sign in', other: 'Other steps' });
    expect(updated?.cases['cases/one.json']?.steps).toEqual([{ action: 'sharedSteps', name: 'Shared Steps', id: 'sign-in' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'other' }]);
    expect(updated?.cases['cases/two.json']?.steps).toEqual([{ action: 'sharedSteps', name: 'Shared Steps', id: 'sign-in' }]);
    expect(bundle.cases['cases/one.json']?.steps[0]).toEqual({ action: 'sharedSteps', name: 'Shared Steps', id: 'login' });
    expect(renameSharedSteps(bundle, 'login', 'other')).toBeUndefined();
    expect(renameSharedSteps(bundle, 'login', ' ')).toBeUndefined();
    expect(renameSharedSteps(bundle, 'missing', 'new')).toBeUndefined();
  });

  it('blocks removal while referenced and preserves references in invalid recovered groups', () => {
    const bundle = createEmptyEditorDraft('example');
    bundle.plan.sharedSteps = { login: [], 'other/group': [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] };
    bundle.plan.sharedStepsDescriptions = { login: 'Sign in', 'other/group': 'Other steps' };
    bundle.cases = { 'cases/one.json': { version: 1, id: 'one', steps: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }] } };
    expect(findSharedStepsReferences(bundle, 'login')).toEqual([
      { document: 'cases/one.json', path: '/steps/0/id' },
      { document: 'plan.json', path: '/sharedSteps/other~1group/0/id' },
    ]);
    expect(removeSharedSteps(bundle, 'login')).toBeUndefined();
    const renamed = renameSharedSteps(bundle, 'login', 'sign-in');
    expect(renamed?.plan.sharedSteps?.['other/group']).toEqual([{ action: 'sharedSteps', name: 'Shared Steps', id: 'sign-in' }]);
    expect(removeSharedSteps(bundle, 'other/group')?.plan.sharedSteps).toEqual({ login: [] });
    expect(removeSharedSteps(bundle, 'other/group')?.plan.sharedStepsDescriptions).toEqual({ login: 'Sign in' });
    expect(removeSharedSteps(bundle, 'missing')).toBeUndefined();
  });
});
