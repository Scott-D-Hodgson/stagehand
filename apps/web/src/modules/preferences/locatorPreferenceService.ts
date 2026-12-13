export type LocatorPreference = 'role' | 'label' | 'css' | 'xpath';

export const locatorPreferenceStorageKey = 'stagehand.locator-preference';

/*
Reads the preferred locator type from local browser storage.
---
Inputs: Optional storage for the editor preference.
---
Output: A supported locator type, defaulting to Role.
*/
export function readLocatorPreference(storage?: Pick<Storage, 'getItem'>): LocatorPreference {
  try {
    const value = (storage ?? window.localStorage).getItem(locatorPreferenceStorageKey);
    return value === 'label' || value === 'css' || value === 'xpath' ? value : 'role';
  } catch {
    return 'role';
  }
}

/*
Remembers the chosen locator type without changing plan data.
---
Inputs: A locator type and optional browser storage.
---
Output: A best-effort local preference update.
*/
export function saveLocatorPreference(value: LocatorPreference, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? window.localStorage).setItem(locatorPreferenceStorageKey, value);
  } catch {
    return;
  }
}
