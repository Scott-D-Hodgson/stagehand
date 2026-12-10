import type { LocatorWait } from '@stagehand/plan-schema';

/** The current editor supports Role/Accessible-name locator waits. */
export type LocatorWaitDraft = Omit<LocatorWait, 'waitFor'> & {
  waitFor: Extract<LocatorWait['waitFor'], { role: string }>;
};
