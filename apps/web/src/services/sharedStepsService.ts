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

/*
Updates one existing shared-step group while preserving the rest of the plan.
---
Inputs: A plan, group identifier, and replacement steps.
---
Output: An updated plan, or undefined when the group is absent or nested reuse is attempted.
*/
export function updateSharedSteps(plan: PlanDraft, id: string, steps: unknown[]): PlanDraft | undefined {
  if (!Object.hasOwn(plan.sharedSteps ?? {}, id) || steps.some((step) => typeof step === 'object' && step !== null && 'action' in step && step.action === 'sharedSteps')) {
    return undefined;
  }
  return { ...plan, sharedSteps: { ...plan.sharedSteps, [id]: steps } };
}
