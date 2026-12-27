import { describe, expect, it } from 'vitest';
import { validateCase, type AssertTextStep } from '@stagehand/plan-schema';
import { isAssertTextStepDraft } from './assertTextStepDraft';

describe('isAssertTextStepDraft', () => {
  it('recognises incomplete Assert text data without changing it', () => {
    const draft = { action: 'assertText', name: 'Assert text', expected: { locales: { 'fr-CA': 'Bonjour' } }, extra: 'preserved' };
    expect(isAssertTextStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'assertText', name: 'Assert text', expected: { locales: { 'fr-CA': 'Bonjour' } }, extra: 'preserved' });
    expect(isAssertTextStepDraft({ action: 'assertText' })).toBe(true);
  });

  it('does not classify other values as Assert text drafts', () => {
    expect(isAssertTextStepDraft(null)).toBe(false);
    expect(isAssertTextStepDraft({ action: 'assertHtml' })).toBe(false);
    expect(isAssertTextStepDraft('assertText')).toBe(false);
  });
});

describe('authored AssertTextStep', () => {
  it('matches the schema for expectations, locators, settings, and waits', () => {
    const step = {
      action: 'assertText', name: 'Assert text',
      locator: { css: '#target' },
      expected: { default: 'Hello', locales: { 'fr-CA': 'Bonjour' } },
      description: 'Check the greeting',
      before: [{ delay: 100 }],
      after: [{ waitForState: 'domcontentloaded' }],
      soft: true,
    } satisfies AssertTextStep;
    expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
    const variableStep = { ...step, expected: { default: '{{greeting}}' } } satisfies AssertTextStep;
    expect(validateCase({ version: 1, id: 'test', steps: [variableStep] }).valid).toBe(true);
  });
});
