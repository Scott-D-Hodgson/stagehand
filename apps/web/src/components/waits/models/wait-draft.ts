import type { DelayWaitDraft } from './delayWaitDraft';
import type { LocatorWaitDraft } from './locatorWaitDraft';
import type { PageStateWaitDraft } from './pageStateWaitDraft';

export type WaitDraft = DelayWaitDraft | LocatorWaitDraft | PageStateWaitDraft;

/*
Determines whether a raw wait can be displayed by the current editor.
---
Inputs: An unknown item from an interaction Before or After list.
---
Output: Whether the value has the fields required by the editor, without validating the contract.
*/
export function isWaitDraft(value: unknown): value is WaitDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  if ('timeout' in value && value.timeout !== undefined && typeof value.timeout !== 'number') {
    return false;
  }
  if ('delay' in value) {
    return typeof value.delay === 'number';
  }
  if ('waitFor' in value) {
    const locator = value.waitFor;
    return typeof locator === 'object' && locator !== null && !Array.isArray(locator)
      && 'role' in locator && typeof locator.role === 'string'
      && (!('name' in locator) || locator.name === undefined || typeof locator.name === 'string');
  }
  return 'waitForState' in value && (value.waitForState === 'domcontentloaded' || value.waitForState === 'networkidle');
}
