export interface AssociatedLabelDraftOptions {
  enabled: boolean;
  literal: string;
  locales?: Record<string, string>;
}

/*
Builds an associated-label expectation from its form state.
---
Inputs: The enabled state, authored value, and locale overrides.
---
Output: An optional string expectation with independent locale overrides.
*/
export function createAssociatedLabelDraft(options: AssociatedLabelDraftOptions): { default: string; locales?: Record<string, string> } | undefined {
  if (!options.enabled) {
    return undefined;
  }
  return { default: options.literal, ...(options.locales === undefined ? {} : { locales: { ...options.locales } }) };
}
