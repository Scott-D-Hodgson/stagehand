import { ref } from 'vue';

export type EditorFeature = 'locale' | 'variables' | 'browser' | 'overrides' | 'accessibility' | 'sharedSteps' | 'notifications';
export type EditorFeatures = Record<EditorFeature, boolean>;
const storageKey = 'stagehand.editor-features';
export const defaultEditorFeatures: Readonly<EditorFeatures> = { locale: false, variables: false, browser: false, overrides: false, accessibility: false, sharedSteps: false, notifications: false };

/*
Reads saved visibility preferences without changing plan data.
---
Inputs: Optional browser storage.
---
Output: Known feature preferences, defaulting to the simple interface.
*/
export function readEditorFeatures(storage?: Pick<Storage, 'getItem'>): EditorFeatures {
  try {
    const value: unknown = JSON.parse(storage?.getItem(storageKey) ?? 'null');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return { ...defaultEditorFeatures };
    }
    return Object.fromEntries(Object.keys(defaultEditorFeatures).map((key) => [key, (value as Record<string, unknown>)[key] === true])) as EditorFeatures;
  } catch {
    return { ...defaultEditorFeatures };
  }
}

/*
Reads the initial feature settings when browser storage can be accessed.
---
Inputs: The current browser environment.
---
Output: Saved or default feature preferences.
*/
function initialEditorFeatures(): EditorFeatures {
  try {
    return readEditorFeatures(typeof window === 'undefined' ? undefined : window.localStorage);
  } catch {
    return { ...defaultEditorFeatures };
  }
}

export const editorFeatures = ref<EditorFeatures>(initialEditorFeatures());

/*
Changes one interface feature and remembers the preference when storage is available.
---
Inputs: Feature name, visibility, and optional browser storage.
---
Output: Updated interface state without modifying the open plan.
*/
export function setEditorFeature(feature: EditorFeature, enabled: boolean, storage?: Pick<Storage, 'setItem'>): void {
  editorFeatures.value = { ...editorFeatures.value, [feature]: enabled };
  try {
    (storage ?? (typeof window === 'undefined' ? undefined : window.localStorage))?.setItem(storageKey, JSON.stringify(editorFeatures.value));
  } catch {
    return;
  }
}
