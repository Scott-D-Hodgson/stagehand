import { describe, expect, it } from 'vitest';
import { updateStepLocaleOverride } from './stepLocaleOverrideService';

describe('updateStepLocaleOverride', () => {
  const step = { action: 'assertValue', name: 'Assert value', expected: { default: 'Default', locales: { 'fr-CA': 'Avant' }, extra: true }, associatedLabel: { default: 'Label' }, description: 'Context' };

  it('adds and edits overrides without changing the original or unrelated fields', () => {
    const added = updateStepLocaleOverride(step, { target: 'expected', locale: 'de-DE', value: 'Wert' });
    expect(added).toEqual({ ...step, expected: { ...step.expected, locales: { 'fr-CA': 'Avant', 'de-DE': 'Wert' } } });
    expect(step.expected.locales).toEqual({ 'fr-CA': 'Avant' });
    expect(updateStepLocaleOverride(added, { target: 'expected', locale: 'de-DE', originalLocale: 'fr-CA', value: 'Neu' })).toEqual({ ...step, expected: { ...step.expected, locales: { 'de-DE': 'Neu' } } });
  });

  it('removes one associated-label override and keeps other fields', () => {
    const withLocales = { ...step, associatedLabel: { default: 'Label', locales: { 'fr-CA': 'Nom', 'de-DE': 'Name' } } };
    expect(updateStepLocaleOverride(withLocales, { target: 'associatedLabel', locale: 'fr-CA' })).toEqual({ ...withLocales, associatedLabel: { default: 'Label', locales: { 'de-DE': 'Name' } } });
  });

  it('does not add literal overrides to a variable reference or malformed target', () => {
    expect(updateStepLocaleOverride({ expected: { default: { var: 'greeting' } } }, { target: 'expected', locale: 'fr-CA', value: 'Bonjour' })).toBeUndefined();
    expect(updateStepLocaleOverride({ expected: null }, { target: 'expected', locale: 'fr-CA', value: 'Bonjour' })).toBeUndefined();
  });
});
