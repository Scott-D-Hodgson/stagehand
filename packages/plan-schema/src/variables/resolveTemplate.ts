import { resolveEnvironmentValue } from "./environment.js";
import { resolveVariable } from "./resolve.js";
import { parseVariableTemplate } from "./template.js";
import type { ResolveVariableOptions } from "./types.js";

export interface ResolveVariableTemplateOptions extends Omit<ResolveVariableOptions, "name"> {
  template: string;
  protectedValuePolicy: "allow" | "forbid";
  environment?: Readonly<Record<string, string | undefined>>;
}

export type ResolvedVariableTemplatePart =
  | { kind: "text"; value: string }
  | { kind: "variable"; name: string; value: string; protected: boolean };

export type ResolveVariableTemplateResult =
  | { resolved: true; value: string; parts: ResolvedVariableTemplatePart[]; protectedValues: string[] }
  | { resolved: false; reason: "invalidTemplate" | "invalidLocale" | "missingVariable" | "invalidDateVariable" | "missingRunDate" | "protectedValueForbidden" | "missingEnvironmentVariable"; offset: number; message: string; variableName?: string; environmentVariable?: string };

/*
Resolves one template using existing scope and locale rules.
---
Inputs: Authored text, variable scopes, locale, and protected-value policy.
---
Output: Resolved text and parts or a failure without resolved values.
*/
export function resolveVariableTemplate(options: ResolveVariableTemplateOptions): ResolveVariableTemplateResult {
  const parsed = parseVariableTemplate(options.template);
  if (!parsed.valid) {
    return { resolved: false, reason: "invalidTemplate", offset: parsed.offset, message: parsed.message };
  }
  const parts: ResolvedVariableTemplatePart[] = [];
  const protectedValues = new Set<string>();
  for (const part of parsed.parts) {
    if (part.kind === "text") {
      parts.push(part);
      continue;
    }
    const result = resolveVariable({ ...options, name: part.name });
    if (!result.resolved) {
      return { resolved: false, reason: result.reason, offset: part.offset, variableName: part.name, message: result.message };
    }
    if (typeof result.value === "object") {
      if (options.protectedValuePolicy === "forbid") {
        return { resolved: false, reason: "protectedValueForbidden", offset: part.offset, variableName: part.name, message: "Protected variables are not allowed in this field." };
      }
      const environmentResult = resolveEnvironmentValue({ value: result.value, environment: options.environment ?? {} });
      if (!environmentResult.resolved) {
        return { resolved: false, reason: environmentResult.reason, offset: part.offset, variableName: part.name, environmentVariable: environmentResult.environmentVariable, message: environmentResult.message };
      }
      protectedValues.add(environmentResult.value);
      parts.push({ kind: "variable", name: part.name, value: environmentResult.value, protected: true });
      continue;
    }
    parts.push({ kind: "variable", name: part.name, value: String(result.value), protected: false });
  }
  return { resolved: true, value: parts.map((part) => part.value).join(""), parts, protectedValues: [...protectedValues] };
}
