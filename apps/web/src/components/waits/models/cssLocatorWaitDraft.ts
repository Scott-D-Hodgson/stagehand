import type { CssLocatorWait } from '@stagehand/plan-schema';

/** An editable css locator wait. */
export type CssLocatorWaitDraft = CssLocatorWait;

/*
Identifies a css locator wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable css wait fields.
*/
export function isCssLocatorWaitDraft(value: unknown): value is CssLocatorWaitDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || 'delay' in value || !('waitFor' in value)) {
    return false;
  }
  if (('timeout' in value && value.timeout !== undefined && typeof value.timeout !== 'number') || ('description' in value && value.description !== undefined && typeof value.description !== 'string')) {
    return false;
  }
  const locator = value.waitFor;
  return typeof locator === 'object' && locator !== null && !Array.isArray(locator) && 'css' in locator && typeof locator.css === 'string' && !('xpath' in locator) && !('role' in locator) && !('label' in locator) && (!('innerText' in locator) || typeof locator.innerText === 'string');
}
