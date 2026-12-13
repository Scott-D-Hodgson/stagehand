import type { RoleLocatorWait } from '@stagehand/plan-schema';

/** An editable role locator wait. */
export type RoleLocatorWaitDraft = RoleLocatorWait;

/*
Identifies a role locator wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable role wait fields.
*/
export function isRoleLocatorWaitDraft(value: unknown): value is RoleLocatorWaitDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || 'delay' in value || !('waitFor' in value)) {
    return false;
  }
  if (('timeout' in value && value.timeout !== undefined && typeof value.timeout !== 'number') || ('description' in value && value.description !== undefined && typeof value.description !== 'string')) {
    return false;
  }
  const locator = value.waitFor;
  return typeof locator === 'object' && locator !== null && !Array.isArray(locator) && 'role' in locator && typeof locator.role === 'string' && !('css' in locator) && !('xpath' in locator) && !('label' in locator) && (!('name' in locator) || locator.name === undefined || typeof locator.name === 'string') && !('innerText' in locator);
}
