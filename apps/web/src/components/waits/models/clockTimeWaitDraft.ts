import type { ClockTimeWait } from '@stagehand/plan-schema';

export type ClockTimeWaitDraft = ClockTimeWait;

/*
Identifies a clock-time wait the editor can display.
---
Inputs: An unknown recovered or imported value.
---
Output: Whether the value has editable clock-time fields.
*/
export function isClockTimeWaitDraft(value: unknown): value is ClockTimeWaitDraft {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && !('delay' in value) && !('waitFor' in value) && !('waitForState' in value)
    && 'waitUntil' in value && typeof value.waitUntil === 'string'
    && (!('timeZone' in value) || value.timeZone === undefined || value.timeZone === 'local' || value.timeZone === 'plan')
    && (!('past' in value) || value.past === undefined || value.past === 'immediate' || value.past === 'nextDay')
    && (!('description' in value) || value.description === undefined || typeof value.description === 'string');
}

/*
Validates a clock-time wait against its Plan settings.
---
Inputs: A clock-time draft and the configured Plan time zone.
---
Output: Whether the draft can be applied.
*/
export function isValidClockTimeWait(item: ClockTimeWaitDraft, planTimeZone: unknown): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(item.waitUntil)
    && (item.timeZone !== 'plan' || (typeof planTimeZone === 'string' && planTimeZone.trim() !== ''));
}
