import type { SelectOptionStep, RoleLocator } from '@stagehand/plan-schema';

/** An imported or recovered Select option Step may be incomplete until repaired. */
export type SelectOptionStepDraft = { action: 'selectOption' }
  & Partial<Record<Exclude<keyof SelectOptionStep, 'action'>, unknown>>
  & Record<string, unknown>;

/** Editable dialog values can be incomplete before validation succeeds. */
export interface SelectOptionStepForm extends Required<RoleLocator> {
  selection: string;
  selectionReference?: string;
  selectionMode: 'label' | 'value';
}

/*
Identifies a Select option draft without assuming its fields are valid.
---
Inputs: A step from an imported or recovered document.
---
Output: Whether the value is an object identifying a Select option action.
*/
export function isSelectOptionStepDraft(value: unknown): value is SelectOptionStepDraft {
  return typeof value === 'object' && value !== null && 'action' in value && value.action === 'selectOption';
}
