import { describe, expect, it } from 'vitest';
import { validateCase, type NavigateStep } from '@stagehand/plan-schema';
import { isNavigateStepDraft } from './navigateStepDraft';

describe('isNavigateStepDraft', () => {
  it('recognises incomplete Navigate data without changing it', () => {
    const draft = { action: 'navigate', name: 'Navigate', protocol: 'invalid', url: '{{site}}', extra: 'preserved' };
    expect(isNavigateStepDraft(draft)).toBe(true);
    expect(draft).toEqual({ action: 'navigate', name: 'Navigate', protocol: 'invalid', url: '{{site}}', extra: 'preserved' });
    expect(isNavigateStepDraft({ action: 'navigate' })).toBe(true);
  });

  it('does not classify other values as Navigate drafts', () => {
    expect(isNavigateStepDraft(null)).toBe(false);
    expect(isNavigateStepDraft({ action: 'fill' })).toBe(false);
    expect(isNavigateStepDraft('navigate')).toBe(false);
  });
});

describe('authored NavigateStep', () => {
  it('matches the schema for both protocols, variable references, and waits', () => {
    for (const protocol of ['http://', 'https://'] as const) {
      const step = {
        action: 'navigate', name: 'Navigate',
        protocol,
        url: '{{site}}',
        description: 'Open the site',
        before: [{ delay: 100 }],
        after: [{ waitForState: 'domcontentloaded' }],
        timeout: 5000,
      } satisfies NavigateStep;
      expect(validateCase({ version: 1, id: 'test', steps: [step] }).valid).toBe(true);
    }
  });
});
