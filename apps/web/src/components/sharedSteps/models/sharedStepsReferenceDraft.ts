import type { SharedStepsReference } from '@stagehand/plan-schema';

/** Imported or recovered references may be incomplete until repaired. */
export type SharedStepsReferenceDraft = { action: 'sharedSteps' }
  & Partial<Record<Exclude<keyof SharedStepsReference, 'action'>, unknown>>
  & Record<string, unknown>;

/*
Identifies a shared-step reference without asserting that its fields are valid.
---
Inputs: An unknown imported or recovered step.
---
Output: Whether the step identifies a shared-step reference.
*/
export function isSharedStepsReferenceDraft(value: unknown): value is SharedStepsReferenceDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'sharedSteps';
}
