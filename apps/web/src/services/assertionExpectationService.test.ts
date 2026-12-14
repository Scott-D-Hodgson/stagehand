import { describe, expect, it } from 'vitest';
import { prepareCase } from '@stagehand/plan-schema';
import { createAssertionExpectation } from './assertionExpectationService';

describe('assertion expectation source', () => {
  it.each(['assertText', 'assertHtml', 'assertValue'])('uses the variable locale for %s instead of former literal overrides', (action) => {
    const expected = createAssertionExpectation({ var: 'message' }, { 'fr-CA': 'Ancien' });
    expect(expected).toEqual({ default: { var: 'message' } });
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action, description: 'Check the expected value', locator: { role: 'textbox' }, expected }] }, locale: 'fr-CA', planVariables: { message: { default: 'Hello', locales: { 'fr-CA': 'Bonjour' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ expected: unknown }>)[0]?.expected).toEqual({ default: 'Bonjour' });
    }
  });

  it('retains independent locale overrides for a literal default', () => {
    const locales = { 'fr-CA': 'Bonjour' };
    const expected = createAssertionExpectation('Hello', locales);
    locales['fr-CA'] = 'Modifié';
    expect(expected).toEqual({ default: 'Hello', locales: { 'fr-CA': 'Bonjour' } });
  });

  it.each(['assertText', 'assertHtml', 'assertValue'])('ignores old literal locales when a %s default already references a variable', (action) => {
    const expected = { default: { var: 'message' }, locales: { 'fr-CA': 'Ancien' } };
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action, description: 'Check the expected value', locator: { role: 'textbox' }, expected }] }, locale: 'fr-CA', planVariables: { message: { default: 'Hello', locales: { 'fr-CA': 'Bonjour' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ expected: unknown }>)[0]?.expected).toEqual({ default: 'Bonjour' });
    }
  });

  it('ignores an old literal locale for a variable-backed associated label', () => {
    const associatedLabel = { default: { var: 'message' }, locales: { 'fr-CA': 'Ancien' } };
    const result = prepareCase({ case: { version: 1, id: 'case', steps: [{ action: 'assertValue', description: 'Check the value', locator: { role: 'textbox' }, expected: { default: 'value' }, associatedLabel }] }, locale: 'fr-CA', planVariables: { message: { default: 'Name', locales: { 'fr-CA': 'Nom' } } } });
    expect(result.prepared).toBe(true);
    if (result.prepared) {
      expect((result.case.steps as Array<{ associatedLabel: unknown }>)[0]?.associatedLabel).toEqual({ default: 'Nom' });
    }
  });
});
