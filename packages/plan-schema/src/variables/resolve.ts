import type {
  ResolveVariableOptions,
  ScalarVariableDefinition,
  VariableDefinition,
  VariableValue,
  VariableResolutionResult,
} from "./types.js";
import { resolveDateValue } from "./date.js";

/*
Chooses a localized value or its default.
---
Inputs: Variable definition and locale.
---
Output: The effective variable value.
*/
function selectLocaleValue(definition: ScalarVariableDefinition, locale: string): VariableValue {
  for (const [localeKey, value] of Object.entries(definition.locales ?? {})) {
    if (Intl.getCanonicalLocales(localeKey)[0] === locale) {
      return value;
    }
  }
  return definition.default;
}

/*
Resolves one named variable from its allowed scopes.
---
Inputs: Variable-resolution options.
---
Output: Value metadata or a failure.
*/
export function resolveVariable(options: ResolveVariableOptions): VariableResolutionResult {
  let locale: string;
  try {
    locale = Intl.getCanonicalLocales(options.locale)[0] ?? options.locale;
  } catch {
    return {
      resolved: false,
      reason: "invalidLocale",
      message: "Locale must be a well-formed BCP 47 language tag, such as en-CA.",
    };
  }
  const scopes: Array<[
    "step" | "dataSet" | "case" | "plan",
    Readonly<Record<string, VariableDefinition>> | undefined,
  ]> = [
    ["step", options.stepVariables],
    ["dataSet", options.dataSetVariables],
    ["case", options.caseVariables],
    ["plan", options.planVariables],
  ];
  for (const [source, variables] of scopes) {
    if (variables !== undefined && Object.hasOwn(variables, options.name)) {
      const definition = variables[options.name];
      if (definition !== undefined) {
        if (!("default" in definition)) {
          if (definition.base === "today" && options.today === undefined) {
            return { resolved: false, reason: "missingRunDate", message: "The run's local date is required to resolve Today." };
          }
          const result = resolveDateValue({
            base: definition.base,
            today: options.today ?? definition.base,
            format: definition.format,
            locale,
            ...(definition.offsetDays === undefined ? {} : { offsetDays: definition.offsetDays }),
            ...(definition.locales === undefined ? {} : { locales: definition.locales }),
          });
          return result.resolved
            ? { resolved: true, value: result.value, source, kind: "date" }
            : { resolved: false, reason: "invalidDateVariable", message: result.message };
        }
        return { resolved: true, value: selectLocaleValue(definition, locale), source };
      }
    }
  }
  return {
    resolved: false,
    reason: "missingVariable",
    message: options.dataSetVariables === undefined
      ? `No variable named "${options.name}" is defined in step, case, or plan scope.`
      : `No variable named "${options.name}" is defined in step, selected data set, case, or plan scope.`,
  };
}
