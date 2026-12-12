import { describe, expect, it } from 'vitest';
import { validateCase, type DelayWait, type LocatorWait, type PageStateWait } from '@stagehand/plan-schema';
import { isDelayWaitDraft } from './delayWaitDraft';
import { isLocatorWaitDraft } from './locatorWaitDraft';
import { isPageStateWaitDraft } from './pageStateWaitDraft';

describe('authored Wait types', () => {
  it('match the shared schema for Delay, Locator, and Page-state waits', () => {
    const delay = { delay: 500, timeout: 1000, description: 'Allow rendering' } satisfies DelayWait;
    const locator = { waitFor: { css: '#ready' }, timeout: 1000, description: 'Wait for the target' } satisfies LocatorWait;
    const state = { waitForState: 'domcontentloaded', description: 'Wait for the page' } satisfies PageStateWait;
    const before: (DelayWait | LocatorWait | PageStateWait)[] = [delay, locator, state];
    expect(validateCase({ version: 1, id: 'example', steps: [{ action: 'navigate', protocol: 'https://', url: 'example.com', before }] }).valid).toBe(true);
  });

  it('distinguishes identifying a Delay draft from validating its value', () => {
    const draft = { delay: -1 };
    expect(isDelayWaitDraft(draft)).toBe(true);
    expect(validateCase({ version: 1, id: 'example', steps: [{ action: 'navigate', protocol: 'https://', url: 'example.com', before: [draft] }] }).valid).toBe(false);
    expect(draft).toEqual({ delay: -1 });
  });

  it('recognizes locator waits without accepting malformed alternatives', () => {
    expect(isLocatorWaitDraft({ waitFor: { css: '#ready' } })).toBe(true);
    expect(isLocatorWaitDraft({ waitFor: { css: '#ready', innerText: 'Ready' } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { xpath: '//button', innerText: 'Ready' } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { xpath: '//button' } })).toBe(true);
    expect(isLocatorWaitDraft({ waitFor: { xpath: 42 } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { css: '#ready', xpath: '//button' } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { label: 'Continue' } })).toBe(true);
    expect(isLocatorWaitDraft({ waitFor: { label: 42 } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { label: 'Continue', role: 'button' } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { role: 12 } })).toBe(false);
    expect(isLocatorWaitDraft({ waitFor: { role: 'button', name: 'Continue' } })).toBe(true);
    expect(isDelayWaitDraft({ delay: 10, description: 42 })).toBe(false);
    expect(isPageStateWaitDraft({ waitForState: 'networkidle' })).toBe(true);
    expect(isPageStateWaitDraft({ waitForState: 'unknown' })).toBe(false);
  });

  it('rejects empty or non-string descriptions for each wait type', () => {
    for (const wait of [{ delay: 5 }, { waitFor: { role: 'button' } }, { waitForState: 'networkidle' }]) {
      for (const description of ['', 42]) {
        expect(validateCase({ version: 1, id: 'example', steps: [{ action: 'navigate', protocol: 'https://', url: 'example.com', before: [{ ...wait, description }] }] }).valid).toBe(false);
      }
    }
  });
});
