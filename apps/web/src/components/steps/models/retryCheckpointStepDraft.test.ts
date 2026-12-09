import { describe, expect, it } from 'vitest';
import { validateCase, type RetryCheckpointStep } from '@stagehand/plan-schema';
import { isRetryCheckpointStepDraft } from './retryCheckpointStepDraft';

describe('retry checkpoint models', () => {
  it('identifies recovered checkpoints without claiming invalid data is valid', () => {
    const draft = { action: 'retryCheckpoint', description: 42, extra: 'preserved' };
    expect(isRetryCheckpointStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'retryCheckpoint', description: 42, extra: 'preserved' });
    expect(validateCase({ version: 1, id: 'example', steps: [draft] }).valid).toBe(false);
    expect(isRetryCheckpointStepDraft({ action: 'navigate' })).toBe(false);
    expect(isRetryCheckpointStepDraft(null)).toBe(false);
  });

  it('accepts authored checkpoints with and without a description', () => {
    const empty = { action: 'retryCheckpoint' } satisfies RetryCheckpointStep;
    const described = { action: 'retryCheckpoint', description: 'After sign-in' } satisfies RetryCheckpointStep;
    expect(validateCase({ version: 1, id: 'example', steps: [empty, described] }).valid).toBe(true);
  });
});
