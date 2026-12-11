import type { FillStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Fill Step may be incomplete until it is repaired. */
export type FillStepDraft = { action: 'fill' }
  & Partial<Record<Exclude<keyof FillStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface FillStepForm extends Required<RoleLocator> {
  value: string;
  valueReference?: string;
}

/*
Identifies a Fill draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying a Fill action.
*/
export function isFillStepDraft(value: unknown): value is FillStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'fill';
}
