/*
Removes selected Steps only when the Case still matches the confirmed snapshot.
---
Inputs: Current Steps, selected indexes, and the snapshot captured at confirmation.
---
Output: The retained Steps, or undefined when the selection became unsafe.
*/
export function removeSelectedSteps(steps: readonly unknown[], indexes: readonly number[], snapshot: string): unknown[] | undefined {
  const selected = new Set(indexes);
  if (indexes.length === 0 || selected.size !== indexes.length || indexes.some((index) => !Number.isInteger(index) || index < 0 || index >= steps.length) || JSON.stringify(steps) !== snapshot) return undefined;
  return steps.filter((_, index) => !selected.has(index));
}
