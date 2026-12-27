import { resolveVariableTemplate } from "./resolveTemplate.js";
import { parseVariableTemplate } from "./template.js";
import { resolveVariable } from "./resolve.js";
import type { ResolveVariableTemplateOptions, ResolvedVariableTemplatePart } from "./resolveTemplate.js";

export interface ResolveNavigationTemplateOptions extends Omit<ResolveVariableTemplateOptions, "template" | "protectedValuePolicy" | "environment"> {
  protocol: "http://" | "https://";
  address: string;
}

export type ResolveNavigationTemplateResult =
  | { resolved: true; address: string; url: string }
  | { resolved: false; reason: string; message: string; offset?: number; variableName?: string };

/*
Validates an interpolated hostname as a complete ASCII DNS name or IPv4 host.
---
Inputs: A resolved hostname value.
---
Output: Whether it is a valid, unambiguous hostname.
*/
function isValidHostname(value: string): boolean {
  if (value.length === 0 || value.length > 253 || !value.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) {
    return false;
  }
  try {
    return new URL(`https://${value}`).hostname === value.toLowerCase();
  } catch {
    return false;
  }
}

/*
Formats a URL authority while restricting tokens to the complete hostname.
---
Inputs: Literal and variable parts before the path or query.
---
Output: A formatted authority, or undefined for unsupported token positions.
*/
function formatAuthority(parts: ResolvedVariableTemplatePart[]): string | undefined {
  const variables = parts.filter((part) => part.kind === "variable");
  if (variables.length === 0) {
    return parts.map((part) => part.value).join("");
  }
  const first = parts[0];
  if (variables.length !== 1 || first?.kind !== "variable" || !isValidHostname(first.value)) {
    return undefined;
  }
  const suffix = parts.slice(1).map((part) => part.value).join("");
  return suffix === "" || /^:[0-9]+$/.test(suffix) ? first.value + suffix : undefined;
}

/*
Resolves a Navigate address and encodes tokens according to their URL component.
---
Inputs: A separate HTTP/HTTPS protocol, address, and variable scopes.
---
Output: A resolved address and absolute URL, or a safe failure.
*/
export function resolveNavigationTemplate(options: ResolveNavigationTemplateOptions): ResolveNavigationTemplateResult {
  if (options.protocol !== "http://" && options.protocol !== "https://") {
    return { resolved: false, reason: "invalidProtocol", message: "Navigation requires HTTP or HTTPS." };
  }
  const parsed = parseVariableTemplate(options.address);
  if (parsed.valid) {
    for (const part of parsed.parts) {
      if (part.kind !== "variable") continue;
      const variable = resolveVariable({ ...options, name: part.name });
      if (variable.resolved && (typeof variable.value === "number" || typeof variable.value === "boolean")) {
        return { resolved: false, reason: "invalidNavigationVariable", variableName: part.name, message: "Navigation variables must not be Boolean or numeric." };
      }
    }
  }
  const result = resolveVariableTemplate({ ...options, template: options.address, protectedValuePolicy: "forbid" });
  if (!result.resolved) {
    return result;
  }
  const authority: ResolvedVariableTemplatePart[] = [];
  let component: "authority" | "path" | "query" | "fragment" = "authority";
  let remainder = "";
  let pathSegment = "";
  let segmentHasVariable = false;
  for (const part of result.parts) {
    if (part.kind === "variable") {
      if (component === "authority") {
        authority.push(part);
        continue;
      }
      if (/%[0-9a-f]?$/i.test(remainder)) {
        return { resolved: false, reason: "invalidComponent", variableName: part.name, message: "A navigation token cannot split a percent escape." };
      }
      try {
        const encoded = encodeURIComponent(part.value);
        remainder += encoded;
        if (component === "path") {
          pathSegment += encoded;
          segmentHasVariable = true;
        }
      } catch {
        return { resolved: false, reason: "invalidComponent", variableName: part.name, message: "A navigation variable contains invalid text." };
      }
      continue;
    }
    for (const character of part.value) {
      if (/[\s\\\u0000-\u001f\u007f]/u.test(character)) {
        return { resolved: false, reason: "invalidAddress", message: "Navigation addresses cannot contain whitespace, controls, or backslashes." };
      }
      if (component === "authority" && (character === "/" || character === "?" || character === "#")) {
        component = character === "/" ? "path" : character === "?" ? "query" : "fragment";
        remainder += character;
        continue;
      }
      if (component === "authority") {
        const last = authority[authority.length - 1];
        if (last?.kind === "text") {
          last.value += character;
        } else {
          authority.push({ kind: "text", value: character });
        }
        continue;
      }
      if (component === "path" && (character === "/" || character === "?" || character === "#")) {
        if (segmentHasVariable && /^(?:\.|%2e){1,2}$/i.test(pathSegment)) {
          return { resolved: false, reason: "invalidComponent", message: "A navigation variable cannot form a dot path segment." };
        }
        pathSegment = "";
        segmentHasVariable = false;
        if (character === "?" || character === "#") {
          component = character === "?" ? "query" : "fragment";
        }
      } else if (component === "path") {
        pathSegment += character;
      } else if (component === "query" && character === "#") {
        component = "fragment";
      }
      remainder += character;
    }
  }
  if (segmentHasVariable && /^(?:\.|%2e){1,2}$/i.test(pathSegment)) {
    return { resolved: false, reason: "invalidComponent", message: "A navigation variable cannot form a dot path segment." };
  }
  const host = formatAuthority(authority);
  if (host === undefined) {
    return { resolved: false, reason: "unsupportedHostnameTemplate", message: "A hostname token must represent the complete valid hostname; tokens cannot represent ports or credentials." };
  }
  const address = host + remainder;
  try {
    const url = new URL(options.protocol + address);
    if (!host || host.includes("@") || address.startsWith("/") || /^[a-z][a-z0-9+.-]*:\/\//i.test(address) || url.hostname.length === 0 || url.protocol !== options.protocol.slice(0, -2)) {
      throw new TypeError();
    }
    return { resolved: true, address, url: options.protocol + address };
  } catch {
    return { resolved: false, reason: "invalidAddress", message: "Navigation requires a valid address without a protocol or credentials." };
  }
}
