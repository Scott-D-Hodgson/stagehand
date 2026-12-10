import type { DelayWait } from '@stagehand/plan-schema';

/** Delay form values may be invalid until validation succeeds. */
export type DelayWaitDraft = DelayWait;

/*
Identifies a Delay wait the editor can display without validating its value.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable Delay wait fields.
*/
export function isDelayWaitDraft(value: unknown): value is DelayWaitDraft {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && 'delay' in value && typeof value.delay === 'number'
    && (!('timeout' in value) || value.timeout === undefined || typeof value.timeout === 'number')
    && (!('description' in value) || value.description === undefined || typeof value.description === 'string');
}
