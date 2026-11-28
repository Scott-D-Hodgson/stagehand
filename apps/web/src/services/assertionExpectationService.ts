/*
Builds an assertion expectation using one source for localized values.
---
Inputs: A literal or variable default and optional assertion locale overrides.
---
Output: A variable expectation without overrides, or a literal with its overrides.
*/
export function createAssertionExpectation<T>(value: string | { var: string }, locales?: Record<string, T>): { default: string | { var: string }; locales?: Record<string, T> } {
  if (typeof value !== 'string') {
    return { default: { var: value.var } };
  }
  return { default: value, ...(locales === undefined || Object.keys(locales).length === 0 ? {} : { locales: { ...locales } }) };
}
