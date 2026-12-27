import { describe, expect, it } from 'vitest';
import { validateCase, type SelectOptionStep } from '@stagehand/plan-schema';
import { isSelectOptionStepDraft } from './selectOptionStepDraft';

describe('isSelectOptionStepDraft', () => {
  it('recognises incomplete Select option data without changing it', () => {
    const draft = { action: 'selectOption', name: 'Select option', locator: { css: '#field' }, value: 'x', label: 'y', extra: 'preserved' };
    expect(isSelectOptionStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'selectOption', name: 'Select option', locator: { css: '#field' }, value: 'x', label: 'y', extra: 'preserved' });
    expect(isSelectOptionStepDraft({ action: 'selectOption' })).toBe(true);
  });

  it('does not classify other values as Select option drafts', () => {
    expect(isSelectOptionStepDraft(null)).toBe(false);
    expect(isSelectOptionStepDraft({ action: 'fill' })).toBe(false);
    expect(isSelectOptionStepDraft('selectOption')).toBe(false);
  });
});

describe('authored SelectOptionStep', () => {
  it('matches the schema for either selection mode, variables, and waits', () => {
    const base = { action: 'selectOption' as const, name: 'Select option', locator: { css: '#target' }, before: [{ delay: 100 }], description: 'Choose an option' };
    const byValue = { ...base, value: '{{choice}}' } satisfies SelectOptionStep;
    const byLabel = { ...base, label: 'Example' } satisfies SelectOptionStep;
    expect(validateCase({ version: 1, id: 'test', steps: [byValue, byLabel] }).valid).toBe(true);
    expect(validateCase({ version: 1, id: 'test', steps: [{ ...byValue, label: 'Example' }] }).valid).toBe(false);
  });
});
