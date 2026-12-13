import { describe, expect, it, vi } from 'vitest';
import { locatorPreferenceStorageKey, readLocatorPreference, saveLocatorPreference } from './locatorPreferenceService';

describe('locator preference', () => {
  it('defaults to Role and ignores unsupported values or unavailable storage', () => {
    expect(readLocatorPreference({ getItem: () => null })).toBe('role');
    expect(readLocatorPreference({ getItem: () => 'unknown' })).toBe('role');
    expect(readLocatorPreference({ getItem: () => { throw new Error('unavailable'); } })).toBe('role');
    expect(readLocatorPreference({ getItem: () => 'xpath' })).toBe('xpath');
  });

  it('stores the selected type and tolerates storage failure', () => {
    const setItem = vi.fn();
    saveLocatorPreference('css', { setItem });
    expect(setItem).toHaveBeenCalledWith(locatorPreferenceStorageKey, 'css');
    expect(() => saveLocatorPreference('label', { setItem: () => { throw new Error('unavailable'); } })).not.toThrow();
  });
});
