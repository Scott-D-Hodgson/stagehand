/*
Checks whether a shared-step reference points to a group in the plan.
---
Inputs: An arbitrary step and the plan's shared groups.
---
Output: Whether the step is a missing or malformed shared-step reference.
*/
export function isMissingSharedReference(step: unknown, groups: Record<string, unknown[]> | undefined): boolean {
  if (typeof step !== 'object' || step === null || !('action' in step) || step.action !== 'sharedSteps') {
    return false;
  }
  return !('id' in step) || typeof step.id !== 'string' || !Object.hasOwn(groups ?? {}, step.id);
}
