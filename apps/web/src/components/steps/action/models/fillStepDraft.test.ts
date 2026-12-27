import { describe, expect, it } from 'vitest';
import { isFillStepDraft } from './fillStepDraft';
import { validateCase, type FillStep } from '@stagehand/plan-schema';

describe('isFillStepDraft', () => {
  it('recognises incomplete Fill data without changing it', () => {
    const draft = { action: 'fill', name: 'Fill', locator: { css: '#field' }, value: '{{name}}', extra: 'preserved' };
    expect(isFillStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'fill', name: 'Fill', locator: { css: '#field' }, value: '{{name}}', extra: 'preserved' });
    expect(isFillStepDraft({ action: 'fill' })).toBe(true);
  });

  it('does not classify other values as Fill drafts', () => {
    expect(isFillStepDraft(null)).toBe(false);
    expect(isFillStepDraft({ action: 'type' })).toBe(false);
    expect(isFillStepDraft('fill')).toBe(false);
  });
});

describe('authored FillStep', () => {
  it('matches the schema for variable references, locators, and waits', () => {
    const step = {
      action: 'fill', name: 'Fill',
      locator: { css: '#target' },
      value: '{{input}}',
      description: 'Fill the field',
      before: [{ delay: 100 }],
      after: [{ waitForState: 'domcontentloaded' }],
      scrollIntoView: false,
    } satisfies FillStep;
    expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
  });
});
