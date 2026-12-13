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

/*
Identifies a conditioned Step that cannot be safely edited yet.
---
Inputs: An unknown Step draft.
---
Output: Whether its condition requires the read-only safeguard.
*/
export function hasUnsupportedInnerTextCondition(step: unknown): boolean {
  if (!hasInnerTextCondition(step) || typeof step !== 'object' || step === null || !('locator' in step)) {
    return false;
  }
  const locator = step.locator;
  return !('action' in step && (step.action === 'click' || step.action === 'fill' || step.action === 'type' || step.action === 'selectOption' || step.action === 'assertText' || step.action === 'assertHtml' || step.action === 'assertValue') && typeof locator === 'object' && locator !== null && ('css' in locator || 'xpath' in locator) && 'innerText' in locator && typeof locator.innerText === 'string');
}
