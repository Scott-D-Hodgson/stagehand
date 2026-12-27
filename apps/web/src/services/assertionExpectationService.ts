/*
Builds an assertion expectation with tokenized variable references.
---
Inputs: An authored default string and optional assertion locale overrides.
---
Output: A string expectation with independently retained locale overrides.
*/
export function createAssertionExpectation<T>(value: string, locales?: Record<string, T>): { default: string; locales?: Record<string, T> } {
  return { default: value, ...(locales === undefined || Object.keys(locales).length === 0 ? {} : { locales: { ...locales } }) };
}
