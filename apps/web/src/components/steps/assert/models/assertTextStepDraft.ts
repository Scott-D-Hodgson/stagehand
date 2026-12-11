import type { AssertTextStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Assert text Step may be incomplete until repaired. */
export type AssertTextStepDraft = { action: 'assertText' }
  & Partial<Record<Exclude<keyof AssertTextStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface AssertTextStepForm extends Required<RoleLocator> {
  expected: string;
  expectedReference?: string;
}

/*
Identifies an Assert text draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying an Assert text action.
*/
export function isAssertTextStepDraft(value: unknown): value is AssertTextStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'assertText';
}
