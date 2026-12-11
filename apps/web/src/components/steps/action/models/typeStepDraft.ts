import type { TypeStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Type Step may be incomplete until it is repaired. */
export type TypeStepDraft = { action: 'type' }
  & Partial<Record<Exclude<keyof TypeStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface TypeStepForm extends Required<RoleLocator> {
  text: string;
  textReference?: string;
}

/*
Identifies a Type draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying a Type action.
*/
export function isTypeStepDraft(value: unknown): value is TypeStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'type';
}
