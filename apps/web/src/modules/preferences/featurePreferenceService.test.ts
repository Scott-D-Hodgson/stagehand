import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultEditorFeatures, editorFeatures, readEditorFeatures, setEditorFeature } from './featurePreferenceService';
import { findActiveLocaleValue } from './hiddenLocaleService';
import { resolveHiddenVariable } from './hiddenVariableService';
import { hiddenCaseFeatures } from './hiddenFeatureUsageService';

afterEach(() => { editorFeatures.value = { ...defaultEditorFeatures }; });

describe('editor feature preferences', () => {
  it('warns about hidden Case notifications without modifying their configuration', () => {
    const caseDraft = { version: 1 as const, id: 'example', steps: [], settings: { notifications: { ifttt: { event: 'attempt', keyEnv: 'IFTTT_KEY' } } } };
    expect(hiddenCaseFeatures(caseDraft, undefined)).toContain('notifications');
    setEditorFeature('notifications', true, { setItem: () => undefined });
    expect(hiddenCaseFeatures(caseDraft, undefined)).not.toContain('notifications');
    expect(caseDraft.settings.notifications.ifttt).toEqual({ event: 'attempt', keyEnv: 'IFTTT_KEY' });
  });
  it('defaults to a simple interface and reads only explicitly enabled known flags', () => {
    expect(readEditorFeatures()).toEqual(defaultEditorFeatures);
    expect(readEditorFeatures({ getItem: () => '{"locale":true,"variables":"true","unknown":true}' })).toEqual({ ...defaultEditorFeatures, locale: true });
    expect(readEditorFeatures({ getItem: () => '{' })).toEqual(defaultEditorFeatures);
    expect(readEditorFeatures({ getItem: () => { throw new Error('unavailable'); } })).toEqual(defaultEditorFeatures);
  });

  it('persists preference changes and keeps them usable if storage fails', () => {
    const setItem = vi.fn((_key: string, _value: string) => undefined);
    setEditorFeature('variables', true, { setItem });
    expect(editorFeatures.value.variables).toBe(true);
    expect(JSON.parse(setItem.mock.calls[0]![1])).toEqual({ ...defaultEditorFeatures, variables: true });
    setEditorFeature('locale', true, { setItem: () => { throw new Error('unavailable'); } });
    expect(editorFeatures.value).toMatchObject({ variables: true, locale: true });
  });

  it('finds only the matching canonical locale without changing overrides', () => {
    const overrides = [{ locale: 'fr-ca', value: 'bonjour' }, { locale: 'en-GB', value: 'hello' }];
    expect(findActiveLocaleValue(overrides, 'fr-CA')).toBe('bonjour');
    expect(findActiveLocaleValue(overrides, 'en-CA')).toBeUndefined();
    expect(findActiveLocaleValue(overrides, 'not a locale')).toBeUndefined();
    expect(overrides[0]).toEqual({ locale: 'fr-ca', value: 'bonjour' });
  });

  it('previews scoped localized values without resolving environment secrets', () => {
    const options = { name: 'message', locale: 'fr-CA', planVariables: { message: { default: 'default', locales: { 'fr-CA': 'bonjour' } } } };
    expect(resolveHiddenVariable(options)).toEqual({ kind: 'literal', value: 'bonjour', locale: 'fr-CA' });
    expect(resolveHiddenVariable({ ...options, step: { variables: { message: { default: 'step value' } } } })).toEqual({ kind: 'literal', value: 'step value' });
    const caseDraft = { version: 1 as const, id: 'example', steps: [], variables: { message: { default: 'case value' } }, dataSets: { default: { message: { default: 'data set value' } } } };
    expect(resolveHiddenVariable({ ...options, caseDraft })).toEqual({ kind: 'literal', value: 'data set value' });
    expect(resolveHiddenVariable({ ...options, caseDraft, step: { variables: { message: { default: 'step value' } } } })).toEqual({ kind: 'literal', value: 'step value' });
    expect(resolveHiddenVariable({ ...options, planVariables: { message: { default: { env: 'SECRET_NAME' } } } })).toEqual({ kind: 'runtime' });
    expect(resolveHiddenVariable({ ...options, name: 'unknown' })).toEqual({ kind: 'missing' });
  });
});
