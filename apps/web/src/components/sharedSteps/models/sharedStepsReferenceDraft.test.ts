import { describe, expect, it } from 'vitest';
import { validateCase, type SharedStepsReference } from '@stagehand/plan-schema';
import { isSharedStepsReferenceDraft } from './sharedStepsReferenceDraft';

describe('shared-step reference models', () => {
  it('identifies incomplete recovered references without claiming validity', () => {
    const draft = { action: 'sharedSteps', name: 'Shared Steps', id: 42, extra: 'preserved' };
    expect(isSharedStepsReferenceDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'sharedSteps', name: 'Shared Steps', id: 42, extra: 'preserved' });
    expect(validateCase({ version: 1, id: 'example', steps: [draft] }).valid).toBe(false);
    expect(isSharedStepsReferenceDraft({ action: 'retryCheckpoint' })).toBe(false);
    expect(isSharedStepsReferenceDraft(null)).toBe(false);
  });

  it('matches the authored reference contract', () => {
    const step = { action: 'sharedSteps', name: 'Shared Steps', id: 'sign-in', description: 'Sign in' } satisfies SharedStepsReference;
    expect(validateCase({ version: 1, id: 'example', steps: [step] }).valid).toBe(true);
  });
});
