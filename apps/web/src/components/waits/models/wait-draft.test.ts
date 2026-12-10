import { describe, expect, it } from 'vitest';
import { validateCase, type DelayWait, type LocatorWait, type PageStateWait, type Wait } from '@stagehand/plan-schema';
import { isWaitDraft } from './wait-draft';

describe('authored Wait types', () => {
  it('match the shared schema for Delay, Locator, and Page-state waits', () => {
    const delay = { delay: 500, timeout: 1000 } satisfies DelayWait;
    const locator = { waitFor: { css: '#ready' }, timeout: 1000 } satisfies LocatorWait;
    const state = { waitForState: 'domcontentloaded' } satisfies PageStateWait;
    const before: Wait[] = [delay, locator, state];
    expect(validateCase({ version: 1, id: 'example', steps: [{ action: 'navigate', protocol: 'https://', url: 'example.com', before }] }).valid).toBe(true);
  });

  it('distinguishes identifying a Delay draft from validating its value', () => {
    const draft = { delay: -1 };
    expect(isWaitDraft(draft)).toBe(true);
    expect(validateCase({ version: 1, id: 'example', steps: [{ action: 'navigate', protocol: 'https://', url: 'example.com', before: [draft] }] }).valid).toBe(false);
    expect(draft).toEqual({ delay: -1 });
  });

  it('does not treat unsupported or malformed locators as editable Role waits', () => {
    expect(isWaitDraft({ waitFor: { css: '#ready' } })).toBe(false);
    expect(isWaitDraft({ waitFor: { xpath: '//button' } })).toBe(false);
    expect(isWaitDraft({ waitFor: { label: 'Continue' } })).toBe(false);
    expect(isWaitDraft({ waitFor: { role: 12 } })).toBe(false);
    expect(isWaitDraft({ waitFor: { role: 'button', name: 'Continue' } })).toBe(true);
  });
});
