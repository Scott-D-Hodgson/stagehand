import { describe, expect, it } from 'vitest';
import { prepareCase } from '@stagehand/plan-schema';
import { createAssociatedLabelDraft } from './associatedLabelService';

describe('associated-label draft', () => {
  it('keeps locale overrides when a variable is selected', () => {
    expect(createAssociatedLabelDraft({ enabled: true, literal: '{{label}}', locales: { 'fr-CA': 'Nom' } })).toEqual({ default: '{{label}}', locales: { 'fr-CA': 'Nom' } });
  });

  it('keeps detached literal locale overrides and supports disabling the check', () => {
    const locales = { 'fr-CA': 'Nom' };
    const draft = createAssociatedLabelDraft({ enabled: true, literal: 'Name', locales });
    locales['fr-CA'] = 'Modifié';
    expect(draft).toEqual({ default: 'Name', locales: { 'fr-CA': 'Nom' } });
    expect(createAssociatedLabelDraft({ enabled: false, literal: 'Name', locales })).toBeUndefined();
  });

  it('resolves a token inside the matching label locale during preparation', () => {
    const associatedLabel = createAssociatedLabelDraft({ enabled: true, literal: '{{label}}', locales: { 'fr-CA': 'Libellé : {{label}}' } });
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action: 'assertValue', name: 'Assert value', description: 'Check the value', locator: { role: 'textbox' }, expected: { default: 'value' }, associatedLabel }] }, locale: 'fr-CA', planVariables: { label: { default: 'Name', locales: { 'fr-CA': 'Nom' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ associatedLabel: unknown }>)[0]?.associatedLabel).toEqual({ default: 'Libellé : Nom' });
    }
  });
});
