import { resolveDateValue } from '@stagehand/plan-schema';
import type { DateVariableDefinitionDraft } from './planDraftService';

export const dateFormats = ['MM/dd/yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd', 'dd.MM.yyyy'] as const;

/*
Formats the editor machine's local calendar date without using UTC.
---
Inputs: A JavaScript date, defaulting to the current time.
---
Output: A local YYYY-MM-DD date.
*/
export function localDate(date: Date = new Date()): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/*
Checks and previews a Date variable for an editor locale.
---
Inputs: Date definition, plan locale, and an optional local preview date.
---
Output: The formatted date or a validation failure.
*/
export function previewDateVariable(definition: DateVariableDefinitionDraft, locale: string, today = localDate()) {
  return resolveDateValue({ ...definition, locale, today });
}
