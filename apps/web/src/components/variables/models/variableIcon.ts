import type { VariableDefinitionDraft } from '../../../services/planDraftService';

/*
Selects the icon representing a variable's type.
---
Inputs: A variable definition.
---
Output: Its Font Awesome icon class.
*/
export function variableIcon(definition: VariableDefinitionDraft): string {
  return definition.type === 'date' ? 'fa-solid fa-calendar'
    : typeof definition.default === 'boolean' ? 'fa-solid fa-toggle-on'
    : typeof definition.default === 'number' ? 'fa-solid fa-hashtag'
    : typeof definition.default === 'object' ? 'fa-solid fa-computer' : 'fa-solid fa-font';
}
