import { escapeJsonPointerSegment, isRecord } from "../json.js";
import type { ValidationIssue } from "./types.js";
import { resolveDateValue } from "../variables/date.js";

/*
Checks one locale tag.
---
Inputs: Locale value and JSON Pointer path.
---
Output: Any locale issue.
*/
export function validateLocale(value: unknown, path: string): ValidationIssue[] {
  if (typeof value !== "string") {
    return [];
  }
  try {
    Intl.getCanonicalLocales(value);
    return [];
  } catch {
    return [{
      path,
      keyword: "invalidLocale",
      message: "Locale must be a well-formed BCP 47 language tag, such as en-CA.",
    }];
  }
}

/*
Checks one browser time-zone value.
---
Inputs: Time-zone value and JSON Pointer path.
---
Output: Any time-zone issue.
*/
export function validateTimeZone(value: unknown, path: string): ValidationIssue[] {
  if (typeof value !== "string") {
    return [];
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(0);
    return [];
  } catch {
    return [{
      path,
      keyword: "invalidTimeZone",
      message: "Time zone must be a valid IANA identifier supported by this runtime.",
    }];
  }
}

/*
Checks localized default and locale-specific values.
---
Inputs: Localized value and path.
---
Output: Any locale issues.
*/
export function validateLocalizedValues(input: unknown, path: string): ValidationIssue[] {
  if (!isRecord(input) || !isRecord(input.locales)) {
    return [];
  }
  const issues: ValidationIssue[] = [];
  const canonicalKeys = new Map<string, string>();
  for (const locale of Object.keys(input.locales)) {
    const localePath = `${path}/locales/${escapeJsonPointerSegment(locale)}`;
    let canonicalLocale: string;
    try {
      canonicalLocale = Intl.getCanonicalLocales(locale)[0] ?? locale;
    } catch {
      issues.push({
        path: localePath,
        keyword: "invalidLocale",
        message: "Locale must be a well-formed BCP 47 language tag, such as fr-CA.",
      });
      continue;
    }
    const earlierLocale = canonicalKeys.get(canonicalLocale);
    if (earlierLocale !== undefined) {
      issues.push({
        path: localePath,
        keyword: "duplicateLocale",
        message: `Locale duplicates the canonical locale key at ${path}/locales/${escapeJsonPointerSegment(earlierLocale)}.`,
      });
      continue;
    }
    canonicalKeys.set(canonicalLocale, locale);
  }
  return issues;
}

/*
Checks a group of variable definitions.
---
Inputs: Variables and JSON Pointer path.
---
Output: Any variable issues.
*/
export function validateVariables(input: unknown, path: string): ValidationIssue[] {
  if (!isRecord(input)) {
    return [];
  }
  const issues: ValidationIssue[] = [];
  for (const [name, definition] of Object.entries(input)) {
    const variablePath = `${path}/${escapeJsonPointerSegment(name)}`;
    issues.push(...validateLocalizedValues(
      definition,
      variablePath,
    ));
    if (isRecord(definition) && definition.type === "date" && typeof definition.base === "string" && typeof definition.format === "string") {
      const baseResult = resolveDateValue({ base: definition.base, today: "2000-01-01", format: definition.format, locale: "en-CA" });
      if (!baseResult.resolved) {
        issues.push({ path: variablePath, keyword: "invalidDateVariable", message: baseResult.message });
      }
      if (isRecord(definition.locales)) {
        for (const [locale, format] of Object.entries(definition.locales)) {
          if (typeof format === "string") {
            const result = resolveDateValue({ base: "2000-01-01", today: "2000-01-01", format, locale: "en-CA" });
            if (!result.resolved) {
              issues.push({ path: `${variablePath}/locales/${escapeJsonPointerSegment(locale)}`, keyword: "invalidDateFormat", message: result.message });
            }
          }
        }
      }
    }
  }
  return issues;
}
