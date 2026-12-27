import { describe, expect, it } from 'vitest';
import { validateCase, type TypeStep } from '@stagehand/plan-schema';
import { isTypeStepDraft } from './typeStepDraft';

describe('isTypeStepDraft', () => {
  it('recognises incomplete Type data without changing it', () => {
    const draft = { action: 'type', name: 'Type', locator: { css: '#field' }, text: '{{name}}', extra: 'preserved' };
    expect(isTypeStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'type', name: 'Type', locator: { css: '#field' }, text: '{{name}}', extra: 'preserved' });
    expect(isTypeStepDraft({ action: 'type' })).toBe(true);
  });

  it('does not classify other values as Type drafts', () => {
    expect(isTypeStepDraft(null)).toBe(false);
    expect(isTypeStepDraft({ action: 'fill' })).toBe(false);
    expect(isTypeStepDraft('type')).toBe(false);
  });
});

describe('authored TypeStep', () => {
  it('matches the schema for variable references, locators, and waits', () => {
    const step = {
      action: 'type', name: 'Type',
      locator: { css: '#target' },
      text: '{{input}}',
      description: 'Type in the field',
      before: [{ delay: 100 }],
      after: [{ waitForState: 'domcontentloaded' }],
      scrollIntoView: false,
    } satisfies TypeStep;
    expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
  });
});
