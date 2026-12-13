import type { XPathLocatorWait } from '@stagehand/plan-schema';

/** An editable xpath locator wait. */
export type XPathLocatorWaitDraft = XPathLocatorWait;

/*
Identifies a xpath locator wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable xpath wait fields.
*/
export function isXPathLocatorWaitDraft(value: unknown): value is XPathLocatorWaitDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || 'delay' in value || !('waitFor' in value)) {
    return false;
  }
  if (('timeout' in value && value.timeout !== undefined && typeof value.timeout !== 'number') || ('description' in value && value.description !== undefined && typeof value.description !== 'string')) {
    return false;
  }
  const locator = value.waitFor;
  return typeof locator === 'object' && locator !== null && !Array.isArray(locator) && 'xpath' in locator && typeof locator.xpath === 'string' && !('css' in locator) && !('role' in locator) && !('label' in locator) && (!('innerText' in locator) || typeof locator.innerText === 'string');
}
