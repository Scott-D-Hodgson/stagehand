export { caseSchemaV1, planSchemaV1 } from "./validation/schemas.js";
export { validatePlan } from "./validation/plan.js";
export { validateCase } from "./validation/case.js";
export { validatePlanBundle } from "./validation/bundle.js";
export type { ValidationIssue, ValidationResult } from "./validation/types.js";
export type { FillStep, Locator, Wait } from "./steps/fillStep.js";
export { matchCaseReferences } from "./references/match.js";
export type {
  CaseReferenceMatch,
  CaseReferenceMatchResult,
} from "./references/types.js";
export { resolveVariable } from "./variables/resolve.js";
export { resolveDateValue } from "./variables/date.js";
export type { ResolveDateValueOptions, ResolveDateValueResult } from "./variables/date.js";
export { resolveEnvironmentValue } from "./variables/environment.js";
export { selectCaseDataSet } from "./variables/data-set.js";
export { prepareCase, prepareCaseStep } from "./variables/prepare.js";
export { expandCaseSharedSteps, prepareCaseSharedSteps } from "./variables/shared-steps.js";
export type {
  PrepareCaseOptions,
  PrepareCaseResult,
  PrepareCaseStepOptions,
  PrepareCaseStepResult,
  PrepareCaseSharedStepsOptions,
  PrepareCaseSharedStepsResult,
  ExpandCaseSharedStepsOptions,
  ExpandCaseSharedStepsResult,
  ExpandedCaseStep,
  ResolveVariableOptions,
  ScalarVariableValue,
  ProtectedVariableValue,
  ResolveEnvironmentValueOptions,
  ResolveEnvironmentValueResult,
  VariableValue,
  NamedDataSet,
  SelectCaseDataSetOptions,
  SelectCaseDataSetResult,
  VariableDefinition,
  DateVariableDefinition,
  ScalarVariableDefinition,
  VariableResolutionResult,
  SharedSteps,
} from "./variables/types.js";
