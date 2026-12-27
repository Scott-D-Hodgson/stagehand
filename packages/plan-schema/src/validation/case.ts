import { escapeJsonPointerSegment, isRecord } from "../json.js";
import { validateLocalizedValues, validateTimeZone, validateVariables } from "./locale.js";
import { validateCaseSchema } from "./schemas.js";
import { parseVariableTemplate } from "../variables/template.js";
import type { ValidationIssue, ValidationResult } from "./types.js";

/*
Checks case settings that need semantic validation.
---
Inputs: A case value.
---
Output: Any settings issues.
*/
function validateCaseSettings(input: unknown): ValidationIssue[] {
  if (!isRecord(input) || !isRecord(input.settings) || !isRecord(input.settings.browser)) {
    return [];
  }
  return validateTimeZone(input.settings.browser.timeZone, "/settings/browser/timeZone");
}

/*
Checks every case navigation URL.
---
Inputs: A case value.
---
Output: Any URL issues.
*/
function validateNavigationUrls(input: unknown): ValidationIssue[] {
  if (!isRecord(input) || !Array.isArray(input.steps)) {
    return [];
  }
  const issues: ValidationIssue[] = [];
  for (const [stepIndex, step] of input.steps.entries()) {
    if (!isRecord(step) || step.action !== "navigate" || typeof step.url !== "string") {
      continue;
    }
    const path = `/steps/${stepIndex}/url`;
    const template = parseVariableTemplate(step.url);
    if (!template.valid) {
      issues.push({ path, keyword: "invalidTemplate", message: template.message });
      continue;
    }
    if (template.parts.some((part) => part.kind === "variable")) {
      continue;
    }
    try {
      const url = new URL(`${step.protocol}${step.url}`);
      if (
        /^(?:\/|\.{1,2}(?:\/|$))/.test(step.url) || /\s/.test(step.url) || /^[a-z][a-z0-9+.-]*:\/\//i.test(step.url) ||
        (url.protocol !== "http:" && url.protocol !== "https:") ||
        url.hostname.length === 0
      ) {
        throw new TypeError("Navigation URL must be absolute and use HTTP or HTTPS.");
      }
    } catch {
      issues.push({
        path,
        keyword: "invalidNavigationUrl",
        message: "Navigation address must have a valid host and must not include a protocol.",
      });
    }
  }
  return issues;
}

/*
Checks locale keys used by case assertions.
---
Inputs: A case value.
---
Output: Any locale issues.
*/
function validateCaseExpectedLocales(input: unknown): ValidationIssue[] {
  if (!isRecord(input) || !Array.isArray(input.steps)) {
    return [];
  }
  const issues: ValidationIssue[] = [];
  for (const [stepIndex, step] of input.steps.entries()) {
    if (!isRecord(step) || typeof step.action !== "string") {
      continue;
    }
    const stepPath = `/steps/${stepIndex}`;
    if (step.action === "assertText" || step.action === "assertHtml" || step.action === "assertValue") {
      issues.push(...validateLocalizedValues(step.expected, `${stepPath}/expected`));
    }
    if (step.action === "assertValue") {
      issues.push(...validateLocalizedValues(step.associatedLabel, `${stepPath}/associatedLabel`));
    }
  }
  return issues;
}

/*
Checks variable references used by case steps.
---
Inputs: A case value.
---
Output: Any variable issues.
*/
function validateCaseStepVariables(input: unknown): ValidationIssue[] {
  if (!isRecord(input) || !Array.isArray(input.steps)) {
    return [];
  }
  const issues: ValidationIssue[] = [];
  for (const [stepIndex, step] of input.steps.entries()) {
    if (isRecord(step)) {
      issues.push(...validateVariables(step.variables, `/steps/${stepIndex}/variables`));
      if (step.action === "navigate" && typeof step.url === "string" && isRecord(step.variables)) {
        const parsed = parseVariableTemplate(step.url);
        if (parsed.valid) {
          for (const part of parsed.parts) {
            if (part.kind !== "variable") continue;
            const definition = step.variables[part.name];
            if (isRecord(definition) && (typeof definition.default === "boolean" || typeof definition.default === "number")) {
              issues.push({ path: `/steps/${stepIndex}/url`, keyword: "invalidNavigationVariable", message: "Navigation variables must not be Boolean or numeric." });
            }
          }
        }
      }
    }
  }
  return issues;
}

/*
Checks case data-set values and locale keys.
---
Inputs: A case value.
---
Output: Any data-set issues.
*/
function validateCaseDataSets(input: unknown): ValidationIssue[] {
  if (!isRecord(input) || !isRecord(input.dataSets)) {
    return [];
  }
  const issues: ValidationIssue[] = [];
  for (const [name, variables] of Object.entries(input.dataSets)) {
    issues.push(...validateVariables(variables, `/dataSets/${escapeJsonPointerSegment(name)}`));
  }
  return issues;
}

/*
Checks a case against schema and semantic rules.
---
Inputs: Any case value.
---
Output: Valid confirmation or issues.
*/
export function validateCase(input: unknown): ValidationResult {
  const result = validateCaseSchema(input);
  if (!result.valid) {
    return result;
  }
  const issues = [
    ...validateCaseSettings(input),
    ...validateNavigationUrls(input),
    ...validateCaseExpectedLocales(input),
    ...validateVariables(isRecord(input) ? input.variables : undefined, "/variables"),
    ...validateCaseStepVariables(input),
    ...validateCaseDataSets(input),
  ];
  return issues.length === 0 ? result : { valid: false, issues };
}
