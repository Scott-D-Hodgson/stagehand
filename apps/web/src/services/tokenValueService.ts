import { parseVariableTemplate } from '@stagehand/plan-schema';

/*
Reads a variable name only when the entire text is one unescaped token.
---
Inputs: An authored text value.
---
Output: The variable name, or undefined for mixed text and invalid tokens.
*/
export function wholeTokenName(value: string): string | undefined {
  const result = parseVariableTemplate(value);
  if (!result.valid || result.parts.length !== 1) {
    return undefined;
  }
  const part = result.parts[0];
  return part?.kind === 'variable' && part.offset === 0 && value === `{{${part.name}}}` ? part.name : undefined;
}

/*
Checks whether text contains at least one unescaped variable token.
---
Inputs: An authored text value.
---
Output: Whether a variable token is present.
*/
export function containsVariableToken(value: string): boolean {
  const result = parseVariableTemplate(value);
  return result.valid && result.parts.some((part) => part.kind === 'variable');
}

/*
Finds the first variable that completes an unfinished token at the caret.
---
Inputs: Authored text, caret position, and alphabetically ordered names.
---
Output: The remaining token text, or undefined when no completion applies.
*/
export function findVariableCompletion(value: string, caret: number, names: string[]): string | undefined {
  let open = -1;
  for (let index = 0; index < caret;) {
    if (value.startsWith('{{{{', index) || value.startsWith('}}}}', index)) {
      index += 4;
    } else if (value.startsWith('{{', index)) {
      open = index;
      index += 2;
    } else if (value.startsWith('}}', index)) {
      open = -1;
      index += 2;
    } else {
      index += 1;
    }
  }
  if (open < 0 || value.slice(caret).startsWith('}}')) return undefined;
  const prefix = value.slice(open + 2, caret);
  if (/[{}]/.test(prefix)) return undefined;
  const name = names.find((candidate) => candidate.startsWith(prefix));
  return name === undefined ? undefined : `${name.slice(prefix.length)}}}`;
}
