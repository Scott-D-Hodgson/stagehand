import { isRecord } from "../json.js";
import { resolveLocatorTemplate } from "../locators/resolveLocatorTemplate.js";
import type { CssLocator } from "../locators/cssLocator.js";
import type { XPathLocator } from "../locators/xpathLocator.js";
import type { RoleLocator } from "../locators/roleLocator.js";
import type { LabelLocator } from "../locators/labelLocator.js";
import { resolveNavigationTemplate } from "./resolveNavigationTemplate.js";
import { resolveVariableTemplate } from "./resolveTemplate.js";
import type { PrepareCaseStepOptions, VariableDefinition } from "./types.js";

export type PrepareTokenStepResult =
  | { prepared: true; step: Record<string, unknown>; protectedValues: string[] }
  | { prepared: false; path: string; reason: string; message: string; variableName?: string; environmentVariable?: string };

/*
Prepares one tokenized Step without changing its source data.
---
Inputs: A Step, its index, locale, variable scopes, and optional environment.
---
Output: A prepared Step and protected values, or a field-specific failure.
*/
export function prepareTokenStep(options: PrepareCaseStepOptions): PrepareTokenStepResult {
  const step: Record<string, unknown> = { ...structuredClone(options.step) };
  const path = `/steps/${options.stepIndex}`;
  const protectedValues = new Set<string>();
  const stepVariables = isRecord(options.step.variables) ? options.step.variables as Readonly<Record<string, VariableDefinition>> : undefined;
  const context = {
    locale: options.locale,
    ...(options.today === undefined ? {} : { today: options.today }),
    ...(options.planVariables === undefined ? {} : { planVariables: options.planVariables }),
    ...(options.caseVariables === undefined ? {} : { caseVariables: options.caseVariables }),
    ...(options.dataSetVariables === undefined ? {} : { dataSetVariables: options.dataSetVariables }),
    ...(stepVariables === undefined ? {} : { stepVariables }),
  };
  const locatorFailure = (value: unknown, locatorPath: string): PrepareTokenStepResult | undefined => {
    if (!isRecord(value)) {
      return undefined;
    }
    const result = resolveLocatorTemplate({ ...context, locator: value as unknown as CssLocator | XPathLocator | RoleLocator | LabelLocator });
    if (!result.resolved) {
      return { prepared: false, path: `${locatorPath}/${result.field}`, reason: result.reason, message: result.message, ...(result.variableName === undefined ? {} : { variableName: result.variableName }) };
    }
    Object.assign(value, result.locator);
    return undefined;
  };
  const locatorError = locatorFailure(step.locator, `${path}/locator`);
  if (locatorError !== undefined) {
    return locatorError;
  }
  for (const position of ["before", "after"]) {
    const waits = step[position];
    if (!Array.isArray(waits)) {
      continue;
    }
    for (const [index, wait] of waits.entries()) {
      if (isRecord(wait)) {
        const error = locatorFailure(wait.waitFor, `${path}/${position}/${index}/waitFor`);
        if (error !== undefined) {
          return error;
        }
      }
    }
  }
  const fields = step.action === "type" ? ["text"] : step.action === "fill" ? ["value"] : step.action === "selectOption" ? ["value", "label"] : [];
  for (const field of fields) {
    if (field in step && typeof step[field] !== "string") {
      return { prepared: false, path: `${path}/${field}`, reason: "invalidPreparedCase", message: "Step values must be strings." };
    }
    if (typeof step[field] !== "string") {
      continue;
    }
    const result = resolveVariableTemplate({ ...context, template: step[field], protectedValuePolicy: "allow", ...(options.environment === undefined ? {} : { environment: options.environment }) });
    if (!result.resolved) {
      return { prepared: false, path: `${path}/${field}`, reason: result.reason, message: result.message, ...(result.variableName === undefined ? {} : { variableName: result.variableName }), ...(result.environmentVariable === undefined ? {} : { environmentVariable: result.environmentVariable }) };
    }
    step[field] = result.value;
    result.protectedValues.forEach((value) => protectedValues.add(value));
  }
  if (step.action === "navigate" && "url" in step && typeof step.url !== "string") {
    return { prepared: false, path: `${path}/url`, reason: "invalidPreparedCase", message: "Navigation addresses must be strings." };
  }
  if (step.action === "navigate" && typeof step.url === "string" && (step.protocol === "http://" || step.protocol === "https://")) {
    const result = resolveNavigationTemplate({ ...context, protocol: step.protocol, address: step.url });
    if (!result.resolved) {
      return { prepared: false, path: `${path}/url`, reason: result.reason, message: result.message, ...(result.variableName === undefined ? {} : { variableName: result.variableName }) };
    }
    step.url = result.address;
  }
  for (const field of ["expected", "associatedLabel"]) {
    const expected = step[field];
    if (!isRecord(expected)) {
      continue;
    }
    if (typeof expected.default !== "string") {
      return { prepared: false, path: `${path}/${field}/default`, reason: "invalidPreparedCase", message: "Assertion values must be strings." };
    }
    let selected = expected.default;
    let selectedPath = `${path}/${field}/default`;
    if (isRecord(expected.locales)) {
      for (const [key, value] of Object.entries(expected.locales)) {
        if (typeof value !== "string") {
          return { prepared: false, path: `${path}/${field}/locales/${key.replace(/~/g, "~0").replace(/\//g, "~1")}`, reason: "invalidPreparedCase", message: "Assertion locale values must be strings." };
        }
      }
      try {
        const locale = Intl.getCanonicalLocales(options.locale)[0];
        for (const [key, value] of Object.entries(expected.locales)) {
          if (Intl.getCanonicalLocales(key)[0] === locale && typeof value === "string") {
            selected = value;
            selectedPath = `${path}/${field}/locales/${key.replace(/~/g, "~0").replace(/\//g, "~1")}`;
            break;
          }
        }
      } catch {
        return { prepared: false, path: `${path}/${field}`, reason: "invalidLocale", message: "Locale must be a well-formed language tag." };
      }
    }
    const result = resolveVariableTemplate({ ...context, template: selected, protectedValuePolicy: "allow", ...(options.environment === undefined ? {} : { environment: options.environment }) });
    if (!result.resolved) {
      return { prepared: false, path: selectedPath, reason: result.reason, message: result.message, ...(result.variableName === undefined ? {} : { variableName: result.variableName }), ...(result.environmentVariable === undefined ? {} : { environmentVariable: result.environmentVariable }) };
    }
    step[field] = { default: result.value };
    result.protectedValues.forEach((value) => protectedValues.add(value));
  }
  return { prepared: true, step, protectedValues: [...protectedValues] };
}
