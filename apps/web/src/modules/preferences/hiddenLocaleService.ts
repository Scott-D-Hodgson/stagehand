/*
Finds the literal locale override selected by a plan locale.
---
Inputs: Authored locale/value pairs and the plan's locale tag.
---
Output: The matching override value, or nothing when no locale matches.
*/
export function findActiveLocaleValue(overrides: readonly { locale: string; value: string }[], locale: string): string | undefined {
  try {
    const canonical = Intl.getCanonicalLocales(locale)[0];
    return overrides.find((item) => {
      try {
        return Intl.getCanonicalLocales(item.locale)[0] === canonical;
      } catch {
        return false;
      }
    })?.value;
  } catch {
    return undefined;
  }
}
