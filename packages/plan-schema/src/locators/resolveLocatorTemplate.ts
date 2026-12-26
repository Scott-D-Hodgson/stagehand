import { resolveVariableTemplate } from "../variables/resolveTemplate.js";
import { parseVariableTemplate } from "../variables/template.js";
import type { ResolveVariableTemplateOptions, ResolvedVariableTemplatePart } from "../variables/resolveTemplate.js";
import type { CssLocator } from "./cssLocator.js";
import type { XPathLocator } from "./xpathLocator.js";
import type { RoleLocator } from "./roleLocator.js";
import type { LabelLocator } from "./labelLocator.js";

type Locator = CssLocator | XPathLocator | RoleLocator | LabelLocator;
type LocatorField = "css" | "xpath" | "role" | "name" | "label" | "innerText";

export interface ResolveLocatorTemplateOptions extends Omit<ResolveVariableTemplateOptions, "template" | "protectedValuePolicy" | "environment"> {
  locator: Locator;
}

export type ResolveLocatorTemplateResult =
  | { resolved: true; locator: Locator }
  | { resolved: false; field: LocatorField; reason: string; message: string; offset?: number; variableName?: string };

type FieldResult = { resolved: true; value: string } | { resolved: false; field: LocatorField; reason: string; message: string; offset?: number; variableName?: string };

/*
Escapes a substituted CSS string value as hexadecimal code points.
---
Inputs: A resolved variable value.
---
Output: Escaped CSS string content or undefined for unrepresentable characters.
*/
function escapeCssValue(value: string): string | undefined {
  let escaped = "";
  for (const character of value) {
    const code = character.codePointAt(0)!;
    if (code === 0 || (code >= 0xd800 && code <= 0xdfff)) {
      return undefined;
    }
    escaped += `\\${code.toString(16)} `;
  }
  return escaped;
}

/*
Builds an XPath string expression without allowing a value to alter syntax.
---
Inputs: Literal or resolved text.
---
Output: An XPath string expression, or undefined for unsupported characters.
*/
function xpathLiteral(value: string): string | undefined {
  if (/[\u0000\ud800-\udfff]/u.test(value)) {
    return undefined;
  }
  if (!value.includes("'")) {
    return `'${value}'`;
  }
  if (!value.includes('"')) {
    return `"${value}"`;
  }
  return `concat(${value.split("'").map((piece) => `'${piece}'`).join(`, "'", `)})`;
}

/*
Formats CSS parts while permitting tokens only in quoted strings.
---
Inputs: Parsed and resolved template parts.
---
Output: A safe selector or a rejection reason.
*/
function formatCss(parts: ResolvedVariableTemplatePart[]): string | undefined {
  let output = "";
  let quote = "";
  let escaped = false;
  let comment = false;
  for (const part of parts) {
    if (part.kind === "variable") {
      const value = escapeCssValue(part.value);
      if (!quote || escaped || comment || value === undefined) {
        return undefined;
      }
      output += value;
      continue;
    }
    for (let index = 0; index < part.value.length; index += 1) {
      const character = part.value[index]!;
      const next = part.value[index + 1];
      if (comment) {
        if (character === "*" && next === "/") {
          comment = false;
          index += 1;
        }
      } else if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (!quote && character === "/" && next === "*") {
        comment = true;
        index += 1;
      } else if (quote && character === quote) {
        quote = "";
      } else if (!quote && (character === "'" || character === '"')) {
        quote = character;
      }
    }
    output += part.value;
  }
  return output;
}

/*
Formats XPath parts by replacing quoted strings containing variables with expressions.
---
Inputs: Parsed and resolved template parts.
---
Output: A safe selector or a rejection reason.
*/
function formatXPath(parts: ResolvedVariableTemplatePart[]): string | undefined {
  let output = "";
  let quote = "";
  let literal = "";
  let values: string[] = [];
  let hasVariable = false;
  for (const part of parts) {
    if (part.kind === "variable") {
      if (!quote) {
        return undefined;
      }
      values.push(literal, part.value);
      literal = "";
      hasVariable = true;
      continue;
    }
    for (const character of part.value) {
      if (!quote) {
        if (character === "'" || character === '"') {
          quote = character;
        } else {
          output += character;
        }
      } else if (character === quote) {
        if (hasVariable) {
          values.push(literal);
          const expressions = values.map(xpathLiteral);
          if (expressions.some((value) => value === undefined)) {
            return undefined;
          }
          output += `concat(${expressions.join(", ")})`;
        } else {
          output += `${quote}${literal}${quote}`;
        }
        quote = "";
        literal = "";
        values = [];
        hasVariable = false;
      } else {
        literal += character;
      }
    }
  }
  return quote ? undefined : output;
}

/*
Resolves one locator field and safely formats selector tokens when required.
---
Inputs: A field, its authored text, and variable resolution options.
---
Output: Resolved field text or a field-specific failure.
*/
function resolveField(field: LocatorField, text: string, options: ResolveLocatorTemplateOptions): FieldResult {
  const result = resolveVariableTemplate({ ...options, template: text, protectedValuePolicy: "forbid" });
  if (!result.resolved) {
    return { ...result, field };
  }
  const value = field === "css" ? formatCss(result.parts) : field === "xpath" ? formatXPath(result.parts) : result.value;
  return value === undefined
    ? { resolved: false, field, reason: "unsupportedLocatorTemplate", message: "Locator tokens must be in supported quoted values and contain representable text." }
    : { resolved: true, value };
}

/*
Resolves the supported text fields of a locator without reading protected values.
---
Inputs: An authored locator and variable resolution options.
---
Output: A detached locator or a field-specific failure.
*/
export function resolveLocatorTemplate(options: ResolveLocatorTemplateOptions): ResolveLocatorTemplateResult {
  const locator = { ...options.locator };
  if ("role" in locator) {
    const role = parseVariableTemplate(locator.role);
    if (!role.valid) {
      return { resolved: false, field: "role", reason: "invalidTemplate", message: role.message, offset: role.offset };
    }
    if (role.parts.some((part) => part.kind === "variable")) {
      return { resolved: false, field: "role", reason: "unsupportedLocatorTemplate", message: "A Role identifier must be a fixed role; tokens may be used in its accessible name." };
    }
  }
  const fields: LocatorField[] = "css" in locator ? ["css", "innerText"] : "xpath" in locator ? ["xpath", "innerText"] : "role" in locator ? ["name"] : ["label"];
  for (const field of fields) {
    const text = (locator as unknown as Record<string, unknown>)[field];
    if (typeof text !== "string") {
      continue;
    }
    const result = resolveField(field, text, options);
    if (!result.resolved) {
      return result;
    }
    (locator as unknown as Record<string, unknown>)[field] = result.value;
  }
  return { resolved: true, locator };
}
