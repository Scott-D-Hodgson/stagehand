import { describe, expect, it } from 'vitest';
import { validateCase, type RetryCheckpointStep } from '@stagehand/plan-schema';
import { isRetryCheckpointStepDraft } from './retryCheckpointStepDraft';

describe('retry checkpoint models', () => {
  it('identifies recovered checkpoints without claiming invalid data is valid', () => {
    const draft = { action: 'retryCheckpoint', name: 'Retry checkpoint', description: 42, extra: 'preserved' };
    expect(isRetryCheckpointStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'retryCheckpoint', name: 'Retry checkpoint', description: 42, extra: 'preserved' });
    expect(validateCase({ version: 1, id: 'example', steps: [draft] }).valid).toBe(false);
    expect(isRetryCheckpointStepDraft({ action: 'navigate' })).toBe(false);
    expect(isRetryCheckpointStepDraft(null)).toBe(false);
  });

  it('requires a description for authored checkpoints', () => {
    const empty = { action: 'retryCheckpoint' };
    const described = { action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'After sign-in' } satisfies RetryCheckpointStep;
    expect(validateCase({ version: 1, id: 'example', steps: [empty] }).valid).toBe(false);
    expect(validateCase({ version: 1, id: 'example', steps: [described] }).valid).toBe(true);
  });
});
