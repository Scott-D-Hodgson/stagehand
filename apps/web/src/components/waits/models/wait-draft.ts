import type { DelayWaitDraft } from './delayWaitDraft';
import type { LocatorWaitDraft } from './locatorWaitDraft';
import type { PageStateWaitDraft } from './pageStateWaitDraft';

export type WaitDraft = DelayWaitDraft | LocatorWaitDraft | PageStateWaitDraft;

/*
Determines whether a raw value is one of the contract-supported wait drafts.
---
Inputs: An unknown item from an interaction Before or After list.
---
Output: Whether the value can be displayed and updated as a wait draft.
*/
export function isWaitDraft(value: unknown): value is WaitDraft {
  return typeof value === 'object' && value !== null && (('delay' in value && typeof value.delay === 'number') || ('waitFor' in value && typeof value.waitFor === 'object' && value.waitFor !== null) || ('waitForState' in value && (value.waitForState === 'domcontentloaded' || value.waitForState === 'networkidle')));
}
