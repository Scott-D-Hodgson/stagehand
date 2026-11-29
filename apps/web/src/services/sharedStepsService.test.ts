import { describe, expect, it } from 'vitest';
import { createEmptyEditorDraft } from './planDraftService';
import { createSharedSteps } from './sharedStepsService';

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
});
