import type { AssertHtmlStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Assert HTML Step may be incomplete until repaired. */
export type AssertHtmlStepDraft = { action: 'assertHtml' }
  & Partial<Record<Exclude<keyof AssertHtmlStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface AssertHtmlStepForm extends Required<RoleLocator> {
  expected: string;
  expectedReference?: string;
}

/*
Identifies an Assert HTML draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying an Assert HTML action.
*/
export function isAssertHtmlStepDraft(value: unknown): value is AssertHtmlStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'assertHtml';
}
