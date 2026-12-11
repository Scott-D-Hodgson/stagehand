import { describe, expect, it } from 'vitest';
import { isClockTimeWaitDraft, isValidClockTimeWait } from './clockTimeWaitDraft';

describe('clock-time wait drafts', () => {
  it('recognizes clock waits while preserving the contract defaults', () => {
    expect(isClockTimeWaitDraft({ waitUntil: '09:30' })).toBe(true);
    expect(isValidClockTimeWait({ waitUntil: '09:30' }, undefined)).toBe(true);
    expect(isValidClockTimeWait({ waitUntil: '23:59:59', past: 'nextDay' }, undefined)).toBe(true);
    expect(isClockTimeWaitDraft({ waitUntil: '09:30', timeZone: 'other' })).toBe(false);
    expect(isClockTimeWaitDraft({ waitUntil: '09:30', delay: 3 })).toBe(false);
  });

  it('requires a valid clock time and an explicitly configured Plan time zone', () => {
    expect(isValidClockTimeWait({ waitUntil: '' }, undefined)).toBe(false);
    expect(isValidClockTimeWait({ waitUntil: '24:00' }, undefined)).toBe(false);
    expect(isValidClockTimeWait({ waitUntil: '09:30', timeZone: 'plan' }, undefined)).toBe(false);
    expect(isValidClockTimeWait({ waitUntil: '09:30', timeZone: 'plan' }, '  ')).toBe(false);
    expect(isValidClockTimeWait({ waitUntil: '09:30', timeZone: 'plan' }, 'America/Toronto')).toBe(true);
  });
});
