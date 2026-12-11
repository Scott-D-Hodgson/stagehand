import type { AssertValueStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Assert value Step may be incomplete until repaired. */
export type AssertValueStepDraft = { action: 'assertValue' }
  & Partial<Record<Exclude<keyof AssertValueStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface AssertValueStepForm extends Required<RoleLocator> {
  expected: string;
  expectedReference?: string;
}

/*
Identifies an Assert value draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying an Assert value action.
*/
export function isAssertValueStepDraft(value: unknown): value is AssertValueStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'assertValue';
}
