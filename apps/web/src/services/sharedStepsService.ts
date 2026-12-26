import type { EditorBundleDraft, PlanDraft } from './planDraftService';

export interface SharedStepsReference {
  document: string;
  path: string;
}

export interface CaseStepCounts {
  authored: number;
  expanded?: number;
  hasSharedReferences: boolean;
}

export interface SharedStepsCaseUsage {
  caseIndex: number;
  caseName: string;
  steps: unknown[];
}

/*
Finds referenced Cases containing a direct call to a shared-step group.
---
Inputs: An editor bundle and the exact group identifier.
---
Output: Matching Cases in plan order, once per Case path.
*/
export function findSharedStepsCaseUsages(bundle: EditorBundleDraft, id: string): SharedStepsCaseUsage[] {
  const seen = new Set<string>();
  return bundle.plan.cases.flatMap((reference, caseIndex) => {
    const draft = bundle.cases[reference.path];
    if (draft === undefined || seen.has(reference.path) || !draft.steps.some((step) => isSharedStepsReference(step, id))) {
      return [];
    }
    seen.add(reference.path);
    return [{ caseIndex, caseName: draft.name || draft.id, steps: draft.steps }];
  });
}

/*
Counts Case steps and their one-level shared-step expansion.
---
Inputs: Authored Case steps and the plan's shared-step groups.
---
Output: Authored count and, when resolvable, the expanded count.
*/
export function countCaseSteps(steps: readonly unknown[], groups: Readonly<Record<string, unknown>>): CaseStepCounts {
  let expanded = 0;
  let hasSharedReferences = false;
  let unresolved = false;
  for (const step of steps) {
    if (typeof step !== 'object' || step === null || Array.isArray(step)) {
      unresolved = true;
      expanded += 1;
      continue;
    }
    if (!('action' in step) || step.action !== 'sharedSteps') {
      expanded += 1;
      continue;
    }
    hasSharedReferences = true;
    if (!('id' in step) || typeof step.id !== 'string' || !Object.hasOwn(groups, step.id)) {
      unresolved = true;
      continue;
    }
    const group = groups[step.id];
    if (!Array.isArray(group) || group.some((item) => typeof item !== 'object' || item === null || Array.isArray(item) || ('action' in item && item.action === 'sharedSteps'))) {
      unresolved = true;
      continue;
    }
    expanded += group.length;
  }
  return { authored: steps.length, hasSharedReferences, ...(hasSharedReferences && !unresolved ? { expanded } : {}) };
}

/*
Finds references to one shared group in all Case drafts and shared groups.
---
Inputs: An editor bundle and exact group identifier.
---
Output: Document paths identifying each matching reference.
*/
export function findSharedStepsReferences(bundle: EditorBundleDraft, id: string): SharedStepsReference[] {
  const references: SharedStepsReference[] = [];
  for (const [path, caseDraft] of Object.entries(bundle.cases)) {
    caseDraft.steps.forEach((step, index) => {
      if (isSharedStepsReference(step, id)) {
        references.push({ document: path, path: `/steps/${index}/id` });
      }
    });
  }
  for (const [group, steps] of Object.entries(bundle.plan.sharedSteps ?? {})) {
    steps.forEach((step, index) => {
      if (isSharedStepsReference(step, id)) {
        references.push({ document: 'plan.json', path: `/sharedSteps/${group.replace(/~/g, '~0').replace(/\//g, '~1')}/${index}/id` });
      }
    });
  }
  return references;
}

/*
Identifies a step that references an exact shared group.
---
Inputs: A raw step and group identifier.
---
Output: Whether the step is a matching shared-step call.
*/
function isSharedStepsReference(step: unknown, id: string): step is Record<string, unknown> {
  return typeof step === 'object' && step !== null && 'action' in step && step.action === 'sharedSteps' && 'id' in step && step.id === id;
}

/*
Renames one group and every matching Case or recovered nested reference together.
---
Inputs: The editor bundle, current identifier, and requested identifier.
---
Output: An updated bundle, or undefined when the rename cannot be made safely.
*/
export function renameSharedSteps(bundle: EditorBundleDraft, previousId: string, requestedId: string): EditorBundleDraft | undefined {
  const name = requestedId.trim();
  const groups = bundle.plan.sharedSteps;
  if (groups === undefined || !Object.hasOwn(groups, previousId) || name.length === 0 || (name !== previousId && Object.hasOwn(groups, name))) {
    return undefined;
  }
  if (name === previousId) {
    return bundle;
  }
  const renameReference = (step: unknown): unknown => isSharedStepsReference(step, previousId) ? { ...step, id: name } : step;
  const sharedSteps = Object.fromEntries(Object.entries(groups).map(([id, steps]) => [id === previousId ? name : id, steps.map(renameReference)]));
  const sharedStepsDescriptions = bundle.plan.sharedStepsDescriptions === undefined ? undefined : Object.fromEntries(Object.entries(bundle.plan.sharedStepsDescriptions).map(([id, description]) => [id === previousId ? name : id, description]));
  const cases = Object.fromEntries(Object.entries(bundle.cases).map(([path, caseDraft]) => [path, { ...caseDraft, steps: caseDraft.steps.map(renameReference) }]));
  return { plan: { ...bundle.plan, sharedSteps, ...(sharedStepsDescriptions === undefined ? {} : { sharedStepsDescriptions }) }, cases };
}

/*
Removes an unreferenced shared group from the editor bundle.
---
Inputs: The editor bundle and exact group identifier.
---
Output: An updated bundle, or undefined when the group is absent or still referenced.
*/
export function removeSharedSteps(bundle: EditorBundleDraft, id: string): EditorBundleDraft | undefined {
  const groups = bundle.plan.sharedSteps;
  if (groups === undefined || !Object.hasOwn(groups, id) || findSharedStepsReferences(bundle, id).length > 0) {
    return undefined;
  }
  const sharedSteps = Object.fromEntries(Object.entries(groups).filter(([name]) => name !== id));
  const sharedStepsDescriptions = bundle.plan.sharedStepsDescriptions === undefined ? undefined : Object.fromEntries(Object.entries(bundle.plan.sharedStepsDescriptions).filter(([name]) => name !== id));
  return { ...bundle, plan: { ...bundle.plan, sharedSteps, ...(sharedStepsDescriptions === undefined ? {} : { sharedStepsDescriptions }) } };
}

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
