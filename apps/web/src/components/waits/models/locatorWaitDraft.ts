import type { LocatorWait } from '@stagehand/plan-schema';

/** The editor supports Role/Accessible-name, CSS, and XPath locator waits. */
export type LocatorWaitDraft = Omit<LocatorWait, 'waitFor'> & {
  waitFor: Extract<LocatorWait['waitFor'], { role: string } | { css: string } | { xpath: string }>;
};

/*
Identifies a Role Locator wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable Locator wait fields.
*/
export function isLocatorWaitDraft(value: unknown): value is LocatorWaitDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || 'delay' in value || !('waitFor' in value)) {
    return false;
  }
  if (('timeout' in value && value.timeout !== undefined && typeof value.timeout !== 'number') || ('description' in value && value.description !== undefined && typeof value.description !== 'string')) {
    return false;
  }
  const locator = value.waitFor;
  return typeof locator === 'object' && locator !== null && !Array.isArray(locator)
    && (('role' in locator && typeof locator.role === 'string' && !('css' in locator) && !('xpath' in locator)
      && (!('name' in locator) || locator.name === undefined || typeof locator.name === 'string'))
      || ('css' in locator && typeof locator.css === 'string' && !('role' in locator) && !('xpath' in locator))
      || ('xpath' in locator && typeof locator.xpath === 'string' && !('role' in locator) && !('css' in locator)));
}
