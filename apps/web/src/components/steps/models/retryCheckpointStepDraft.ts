import type { RetryCheckpointStep } from '@stagehand/plan-schema';

/** An imported or recovered checkpoint may need repair before validation. */
export type RetryCheckpointStepDraft = { action: 'retryCheckpoint' }
  & Partial<Record<Exclude<keyof RetryCheckpointStep, 'action'>, unknown>>
  & Record<string, unknown>;

/*
Identifies a retry checkpoint without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value identifies a retry checkpoint action.
*/
export function isRetryCheckpointStepDraft(value: unknown): value is RetryCheckpointStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'retryCheckpoint';
}
