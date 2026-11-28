export interface AssociatedLabelDraftOptions {
  enabled: boolean;
  literal: string;
  locales?: Record<string, string>;
  useVariable: boolean;
  variable: string;
}

/*
Builds an associated-label expectation from its form state.
---
Inputs: The enabled state, selected source, values, and literal locale overrides.
---
Output: An optional expectation whose variable source has no literal overrides.
*/
export function createAssociatedLabelDraft(options: AssociatedLabelDraftOptions): { default: string | { var: string }; locales?: Record<string, string> } | undefined {
  if (!options.enabled) {
    return undefined;
  }
  if (options.useVariable) {
    return { default: { var: options.variable } };
  }
  return { default: options.literal, ...(options.locales === undefined ? {} : { locales: { ...options.locales } }) };
}
