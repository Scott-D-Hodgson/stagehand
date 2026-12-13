import type { LabelLocatorWait } from '@stagehand/plan-schema';

/** An editable label locator wait. */
export type LabelLocatorWaitDraft = LabelLocatorWait;

/*
Identifies a label locator wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable label wait fields.
*/
export function isLabelLocatorWaitDraft(value: unknown): value is LabelLocatorWaitDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || 'delay' in value || !('waitFor' in value)) {
    return false;
  }
  if (('timeout' in value && value.timeout !== undefined && typeof value.timeout !== 'number') || ('description' in value && value.description !== undefined && typeof value.description !== 'string')) {
    return false;
  }
  const locator = value.waitFor;
  return typeof locator === 'object' && locator !== null && !Array.isArray(locator) && 'label' in locator && typeof locator.label === 'string' && !('css' in locator) && !('xpath' in locator) && !('role' in locator) && !('innerText' in locator);
}
