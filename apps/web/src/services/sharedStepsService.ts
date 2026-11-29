import type { PlanDraft } from './planDraftService';

/*
Creates an empty shared-step group without replacing an existing group.
---
Inputs: A plan and the requested group identifier.
---
Output: An updated plan, or undefined when the identifier is invalid or already used.
*/
export function createSharedSteps(plan: PlanDraft, id: string): PlanDraft | undefined {
  const name = id.trim();
  if (name.length === 0 || Object.hasOwn(plan.sharedSteps ?? {}, name)) {
    return undefined;
  }
  return { ...plan, sharedSteps: { ...plan.sharedSteps, [name]: [] } };
}
