export interface StepLocaleOverrideChange {
  locale: string;
  originalLocale?: string;
  target: 'associatedLabel' | 'expected';
  value?: string;
}

/*
Changes one localized literal without changing the Step's other settings.
---
Inputs: A Step draft and the locale override to add, edit, or remove.
---
Output: A replacement Step, or undefined when the target is not a literal.
*/
export function updateStepLocaleOverride(step: unknown, change: StepLocaleOverrideChange): Record<string, unknown> | undefined {
  if (typeof step !== 'object' || step === null) return undefined;
  const target = (step as Record<string, unknown>)[change.target];
  if (typeof target !== 'object' || target === null || !('default' in target) || typeof target.default !== 'string') return undefined;
  const original = 'locales' in target && typeof target.locales === 'object' && target.locales !== null && !Array.isArray(target.locales) ? target.locales : {};
  const locales = { ...original } as Record<string, unknown>;
  if (change.originalLocale !== undefined && change.originalLocale !== change.locale) delete locales[change.originalLocale];
  if (change.value === undefined) delete locales[change.locale];
  else locales[change.locale] = change.value;
  return { ...step, [change.target]: { ...target, locales } };
}
