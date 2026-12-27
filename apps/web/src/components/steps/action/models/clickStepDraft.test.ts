import { describe, expect, it } from 'vitest';
import { validateCase, type ClickStep } from '@stagehand/plan-schema';
import { isClickStepDraft } from './clickStepDraft';

describe('isClickStepDraft', () => {
  it('recognises incomplete Click data without changing it', () => {
    const draft = { action: 'click', name: 'Click', locator: { css: '#button' }, extra: 'preserved' };
    expect(isClickStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'click', name: 'Click', locator: { css: '#button' }, extra: 'preserved' });
    expect(isClickStepDraft({ action: 'click' })).toBe(true);
  });

  it('does not classify other values as Click drafts', () => {
    expect(isClickStepDraft(null)).toBe(false);
    expect(isClickStepDraft({ action: 'fill' })).toBe(false);
    expect(isClickStepDraft('click')).toBe(false);
  });
});

describe('authored ClickStep', () => {
  it('matches the schema for locators, variables, and waits', () => {
    const step = {
      action: 'click', name: 'Click',
      locator: { css: '#target' },
      description: 'Click the button',
      variables: { greeting: { default: 'hello' } },
      before: [{ delay: 100 }],
      after: [{ waitForState: 'domcontentloaded' }],
      scrollIntoView: false,
    } satisfies ClickStep;
    expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
  });
});
