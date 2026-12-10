import type { PageStateWait } from '@stagehand/plan-schema';

export type PageStateWaitDraft = PageStateWait;

/*
Identifies a Page-state wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable Page-state wait fields.
*/
export function isPageStateWaitDraft(value: unknown): value is PageStateWaitDraft {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && !('delay' in value) && !('waitFor' in value)
    && 'waitForState' in value && (value.waitForState === 'domcontentloaded' || value.waitForState === 'networkidle')
    && (!('timeout' in value) || value.timeout === undefined || typeof value.timeout === 'number')
    && (!('description' in value) || value.description === undefined || typeof value.description === 'string');
}
