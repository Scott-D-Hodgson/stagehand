import { describe, expect, it } from 'vitest';
import { prepareCase } from '@stagehand/plan-schema';
import { createAssertionExpectation } from './assertionExpectationService';

describe('assertion expectation source', () => {
  it.each(['assertText', 'assertHtml', 'assertValue'])('retains independently localized token text for %s', (action) => {
    const expected = createAssertionExpectation('{{message}}', { 'fr-CA': 'Texte : {{message}}' });
    expect(expected).toEqual({ default: '{{message}}', locales: { 'fr-CA': 'Texte : {{message}}' } });
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action, name: action, description: 'Check the expected value', locator: { role: 'textbox' }, expected }] }, locale: 'fr-CA', planVariables: { message: { default: 'Hello', locales: { 'fr-CA': 'Bonjour' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ expected: unknown }>)[0]?.expected).toEqual({ default: 'Texte : Bonjour' });
    }
  });

  it('retains independent locale overrides for a literal default', () => {
    const locales = { 'fr-CA': 'Bonjour' };
    const expected = createAssertionExpectation('Hello', locales);
    locales['fr-CA'] = 'Modifié';
    expect(expected).toEqual({ default: 'Hello', locales: { 'fr-CA': 'Bonjour' } });
  });

  it.each(['assertText', 'assertHtml', 'assertValue'])('uses the matching locale when a %s default contains a variable', (action) => {
    const expected = { default: '{{message}}', locales: { 'fr-CA': 'Ancien' } };
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action, name: action, description: 'Check the expected value', locator: { role: 'textbox' }, expected }] }, locale: 'fr-CA', planVariables: { message: { default: 'Hello', locales: { 'fr-CA': 'Bonjour' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ expected: unknown }>)[0]?.expected).toEqual({ default: 'Ancien' });
    }
  });

  it('uses the matching locale for a tokenized associated label', () => {
    const associatedLabel = { default: '{{message}}', locales: { 'fr-CA': 'Ancien' } };
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action: 'assertValue', name: 'Assert value', description: 'Check the value', locator: { role: 'textbox' }, expected: { default: 'value' }, associatedLabel }] }, locale: 'fr-CA', planVariables: { message: { default: 'Name', locales: { 'fr-CA': 'Nom' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ associatedLabel: unknown }>)[0]?.associatedLabel).toEqual({ default: 'Ancien' });
    }
  });
});
