export type VariableTemplatePart =
  | { kind: "text"; value: string }
  | { kind: "variable"; name: string; offset: number };

export type ParseVariableTemplateResult =
  | { valid: true; parts: VariableTemplatePart[] }
  | { valid: false; offset: number; message: string };

/*
Parses variable tokens and escaped delimiters without resolving values.
---
Inputs: One authored text field.
---
Output: Ordered literal and variable parts, or a malformed-token location.
*/
export function parseVariableTemplate(input: string): ParseVariableTemplateResult {
  const parts: VariableTemplatePart[] = [];
  let text = "";
  let index = 0;
  while (index < input.length) {
    if (input.startsWith("{{{{", index)) {
      text += "{{";
      index += 4;
      continue;
    }
    if (input.startsWith("}}}}", index)) {
      text += "}}";
      index += 4;
      continue;
    }
    if (input.startsWith("{{", index)) {
      const end = input.indexOf("}}", index + 2);
      if (end === -1) {
        return { valid: false, offset: index, message: "Variable token is missing its closing delimiter." };
      }
      const name = input.slice(index + 2, end);
      if (name.length === 0 || name.includes("{") || name.includes("}")) {
        return { valid: false, offset: index, message: "Variable token must contain a non-empty name without braces." };
      }
      if (text.length > 0) {
        parts.push({ kind: "text", value: text });
        text = "";
      }
      parts.push({ kind: "variable", name, offset: index });
      index = end + 2;
      continue;
    }
    if (input.startsWith("}}", index)) {
      return { valid: false, offset: index, message: "Unexpected closing variable delimiter." };
    }
    text += input[index];
    index += 1;
  }
  if (text.length > 0) {
    parts.push({ kind: "text", value: text });
  }
  return { valid: true, parts };
}
