import type { NavigateStep } from '@stagehand/plan-schema';

/** An imported or recovered Navigate Step may be incomplete until repaired. */
export type NavigateStepDraft = { action: 'navigate' }
  & Partial<Record<Exclude<keyof NavigateStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface NavigateStepForm {
  protocol: 'http://' | 'https://';
  url: string;
  urlReference?: string;
}

/*
Identifies a Navigate draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying a Navigate action.
*/
export function isNavigateStepDraft(value: unknown): value is NavigateStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'navigate';
}
