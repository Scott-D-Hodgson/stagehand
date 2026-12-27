import { describe, expect, it } from 'vitest';
import { createBundledEditorDraft } from '../../services/planDraftService';
import { resolveRecoveryRoute } from './recoveryRouteService';

/*
Creates a recovered bundle with one step and one Before wait.
---
Inputs: None.
---
Output: A small valid route hierarchy for recovery-navigation checks.
*/
function createRouteDraft() {
  const draft = createBundledEditorDraft();
  draft.cases['cases/landing-page.json']!.steps = [{
    action: 'navigate', name: 'Navigate',
    before: [{ delay: 100 }],
    url: 'https://example.test',
  }];
  return draft;
}

describe('recovery route resolution', () => {
  it('restores a shared-step group only when it exists in the recovered plan', () => {
    const draft = createRouteDraft();
    draft.plan.sharedSteps = { 'sign-in': [{ action: 'navigate', name: 'Navigate', before: [{ delay: 100 }] }] };
    const options = { cardIndex: undefined, draft, position: undefined, routeName: 'shared-steps', stepIndex: undefined, waitIndex: undefined };
    expect(resolveRecoveryRoute({ ...options, sharedStepsId: 'sign-in' })).toEqual({ name: 'shared-steps', sharedStepsId: 'sign-in' });
    expect(resolveRecoveryRoute({ ...options, sharedStepsId: 'missing' })).toEqual({ name: 'plan' });
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step', sharedStepsId: 'sign-in', stepIndex: '0' })).toEqual({ name: 'shared-step', sharedStepsId: 'sign-in', stepIndex: 0 });
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-wait', sharedStepsId: 'sign-in', stepIndex: '0', position: 'before', waitIndex: '0' })).toEqual({ name: 'shared-wait', sharedStepsId: 'sign-in', stepIndex: 0, position: 'before', waitIndex: 0 });
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-wait', sharedStepsId: 'sign-in', stepIndex: '0', position: 'after', waitIndex: '0' })).toEqual({ name: 'shared-step', sharedStepsId: 'sign-in', stepIndex: 0 });
  });
  it('keeps a valid Wait route after restoration', () => {
    expect(resolveRecoveryRoute({ cardIndex: '0', draft: createRouteDraft(), position: 'before', routeName: 'wait', stepIndex: '0', waitIndex: '0' })).toEqual({ cardIndex: 0, name: 'wait', position: 'before', stepIndex: 0, waitIndex: 0 });
  });

  it('restores supported action and assertion locator routes and falls back for other Steps', () => {
    const draft = createRouteDraft();
    const options = { cardIndex: '0', draft, position: undefined, routeName: 'step-locator', stepIndex: '0', waitIndex: undefined };
    expect(resolveRecoveryRoute(options)).toEqual({ name: 'step', cardIndex: 0, stepIndex: 0 });
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'click', name: 'Click', locator: { role: 'button' } }];
    expect(resolveRecoveryRoute(options)).toEqual({ name: 'step-locator', cardIndex: 0, stepIndex: 0 });
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'fill', name: 'Fill', locator: { role: 'textbox' }, value: 'example' }];
    expect(resolveRecoveryRoute(options)).toEqual({ name: 'step-locator', cardIndex: 0, stepIndex: 0 });
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'type', name: 'Type', locator: { role: 'textbox' }, text: 'example' }];
    expect(resolveRecoveryRoute(options)).toEqual({ name: 'step-locator', cardIndex: 0, stepIndex: 0 });
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'selectOption', name: 'Select option', locator: { role: 'combobox' }, value: 'example' }];
    expect(resolveRecoveryRoute(options)).toEqual({ name: 'step-locator', cardIndex: 0, stepIndex: 0 });
    for (const action of ['assertText', 'assertHtml', 'assertValue']) {
      draft.cases['cases/landing-page.json']!.steps = [{ action, locator: { role: 'heading' }, expected: { default: 'example' } }];
      expect(resolveRecoveryRoute(options)).toEqual({ name: 'step-locator', cardIndex: 0, stepIndex: 0 });
    }
    draft.plan.sharedSteps = { sample: [{ action: 'click', name: 'Click', locator: { role: 'button' } }] };
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step-locator', sharedStepsId: 'sample' })).toEqual({ name: 'shared-step-locator', sharedStepsId: 'sample', stepIndex: 0 });
    draft.plan.sharedSteps = { sample: [{ action: 'fill', name: 'Fill', locator: { role: 'textbox' }, value: 'example' }] };
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step-locator', sharedStepsId: 'sample' })).toEqual({ name: 'shared-step-locator', sharedStepsId: 'sample', stepIndex: 0 });
    draft.plan.sharedSteps = { sample: [{ action: 'type', name: 'Type', locator: { role: 'textbox' }, text: 'example' }] };
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step-locator', sharedStepsId: 'sample' })).toEqual({ name: 'shared-step-locator', sharedStepsId: 'sample', stepIndex: 0 });
    draft.plan.sharedSteps = { sample: [{ action: 'selectOption', name: 'Select option', locator: { role: 'combobox' }, value: 'example' }] };
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step-locator', sharedStepsId: 'sample' })).toEqual({ name: 'shared-step-locator', sharedStepsId: 'sample', stepIndex: 0 });
    for (const action of ['assertText', 'assertHtml', 'assertValue']) {
      draft.plan.sharedSteps = { sample: [{ action, locator: { role: 'heading' }, expected: { default: 'example' } }] };
      expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step-locator', sharedStepsId: 'sample' })).toEqual({ name: 'shared-step-locator', sharedStepsId: 'sample', stepIndex: 0 });
    }
    draft.plan.sharedSteps = { sample: [{ action: 'navigate' }] };
    expect(resolveRecoveryRoute({ ...options, routeName: 'shared-step-locator', sharedStepsId: 'sample' })).toEqual({ name: 'shared-step', sharedStepsId: 'sample', stepIndex: 0 });
  });

  it('falls back from an invalid Wait to its valid Step', () => {
    expect(resolveRecoveryRoute({ cardIndex: '0', draft: createRouteDraft(), position: 'after', routeName: 'wait', stepIndex: '0', waitIndex: '0' })).toEqual({ cardIndex: 0, name: 'step', stepIndex: 0 });
  });

  it('falls back from an invalid Step to its valid Case', () => {
    expect(resolveRecoveryRoute({ cardIndex: '0', draft: createRouteDraft(), position: undefined, routeName: 'step', stepIndex: '1', waitIndex: undefined })).toEqual({ cardIndex: 0, name: 'case' });
  });

  it('falls back from an invalid Case or Home route to the Plan', () => {
    const draft = createRouteDraft();
    expect(resolveRecoveryRoute({ cardIndex: '1', draft, position: undefined, routeName: 'case', stepIndex: undefined, waitIndex: undefined })).toEqual({ name: 'plan' });
    expect(resolveRecoveryRoute({ cardIndex: undefined, draft, position: undefined, routeName: 'home', stepIndex: undefined, waitIndex: undefined })).toEqual({ name: 'plan' });
  });
});
