import type { ClickStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Click Step may be incomplete until it is repaired. */
export type ClickStepDraft = { action: 'click' }
  & Partial<Record<Exclude<keyof ClickStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface ClickStepForm extends Required<RoleLocator> {
}

/*
Identifies a Click draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying a Click action.
*/
export function isClickStepDraft(value: unknown): value is ClickStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'click';
}
