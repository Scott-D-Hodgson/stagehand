import { describe, expect, it } from 'vitest';
import { validateCase, type AssertHtmlStep } from '@stagehand/plan-schema';
import { isAssertHtmlStepDraft } from './assertHtmlStepDraft';

describe('isAssertHtmlStepDraft', () => {
  it('recognises incomplete Assert HTML data without changing it', () => {
    const draft = { action: 'assertHtml', name: 'Assert HTML', expected: { locales: { 'fr-CA': 'Bonjour' } }, extra: 'preserved' };
    expect(isAssertHtmlStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'assertHtml', name: 'Assert HTML', expected: { locales: { 'fr-CA': 'Bonjour' } }, extra: 'preserved' });
    expect(isAssertHtmlStepDraft({ action: 'assertHtml' })).toBe(true);
  });

  it('does not classify other values as Assert HTML drafts', () => {
    expect(isAssertHtmlStepDraft(null)).toBe(false);
    expect(isAssertHtmlStepDraft({ action: 'assertText' })).toBe(false);
    expect(isAssertHtmlStepDraft('assertHtml')).toBe(false);
  });
});

describe('authored AssertHtmlStep', () => {
  it('matches the schema for expectations, locators, settings, and waits', () => {
    const step = {
      action: 'assertHtml', name: 'Assert HTML',
      locator: { css: '#target' },
      expected: { default: '<b>Hello</b>', locales: { 'fr-CA': '<b>Bonjour</b>' } },
      description: 'Check the greeting',
      before: [{ delay: 100 }],
      after: [{ waitForState: 'domcontentloaded' }],
      soft: true,
    } satisfies AssertHtmlStep;
    expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
    const variableStep = { ...step, expected: { default: '{{greeting}}' } } satisfies AssertHtmlStep;
    expect(validateCase({ version: 1, id: 'test', steps: [variableStep] }).valid).toBe(true);
  });
});
