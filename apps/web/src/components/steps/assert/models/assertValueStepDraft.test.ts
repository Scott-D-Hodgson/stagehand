import { describe, expect, it } from 'vitest';
import { validateCase, type AssertValueStep } from '@stagehand/plan-schema';
import { isAssertValueStepDraft } from './assertValueStepDraft';

describe('isAssertValueStepDraft', () => {
  it('recognises incomplete Assert value data without changing it', () => {
    const draft = { action: 'assertValue', name: 'Assert value', expected: { locales: { 'fr-CA': 'Bonjour' } }, extra: 'preserved' };
    expect(isAssertValueStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'assertValue', name: 'Assert value', expected: { locales: { 'fr-CA': 'Bonjour' } }, extra: 'preserved' });
    expect(isAssertValueStepDraft({ action: 'assertValue' })).toBe(true);
  });

  it('does not classify other values as Assert value drafts', () => {
    expect(isAssertValueStepDraft(null)).toBe(false);
    expect(isAssertValueStepDraft({ action: 'assertText' })).toBe(false);
    expect(isAssertValueStepDraft('assertValue')).toBe(false);
  });
});

describe('authored AssertValueStep', () => {
  it('matches the schema for expectations, locators, settings, and waits', () => {
    const step = {
      action: 'assertValue', name: 'Assert value',
      locator: { css: '#target' },
      expected: { default: 'Hello', locales: { 'fr-CA': 'Bonjour' } },
      associatedLabel: { default: 'Name', locales: { 'fr-CA': 'Nom' } },
      description: 'Check the greeting',
      before: [{ delay: 100 }],
      after: [{ waitForState: 'domcontentloaded' }],
      soft: true,
    } satisfies AssertValueStep;
    expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
    const variableStep = { ...step, expected: { default: '{{greeting}}' } } satisfies AssertValueStep;
    expect(validateCase({ version: 1, id: 'test', steps: [variableStep] }).valid).toBe(true);
  });
});
