import { describe, expect, it } from 'vitest';
import { createEmptyEditorDraft } from './planDraftService';
import { createSharedSteps, updateSharedSteps } from './sharedStepsService';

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
    plan.sharedSteps = { first: [], other: [{ action: 'click', locator: { role: 'button' } }] };
    const steps = [{ action: 'navigate', protocol: 'https://', url: 'example.com' }];
    const updated = updateSharedSteps(plan, 'first', steps);
    expect(updated?.sharedSteps).toEqual({ first: steps, other: plan.sharedSteps.other });
    expect(plan.sharedSteps.first).toEqual([]);
    expect(updateSharedSteps(plan, 'missing', steps)).toBeUndefined();
    expect(updateSharedSteps(plan, 'first', [{ action: 'sharedSteps', id: 'other' }])).toBeUndefined();
  });
});
