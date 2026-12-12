/*
Identifies a Step whose target contains an editor-unsupported text condition.
---
Inputs: An unknown Step draft.
---
Output: Whether the target must remain read-only to preserve its condition.
*/
export function hasInnerTextCondition(step: unknown): boolean {
  if (typeof step !== 'object' || step === null || !('locator' in step)) {
    return false;
  }
  const locator = step.locator;
  return typeof locator === 'object' && locator !== null && 'innerText' in locator;
}
