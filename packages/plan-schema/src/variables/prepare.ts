import { isRecord } from "../json.js";
import { validateCase } from "../validation/case.js";
import { prepareTokenStep } from "./prepareTokenStep.js";
import type {
  PrepareCaseOptions,
  PrepareCaseResult,
  PrepareCaseStepOptions,
  PrepareCaseStepResult,
  VariableDefinition,
} from "./types.js";

/*
Prepares one case step before browser work starts.
---
Inputs: Step and preparation options.
---
Output: Prepared step or a failure.
*/
export function prepareCaseStep(options: PrepareCaseStepOptions): PrepareCaseStepResult {
  const tokens = prepareTokenStep(options);
  if (!tokens.prepared) {
    const reason = tokens.reason === "missingEnvironmentVariable" ? "unresolvedProtectedValue"
      : tokens.reason === "missingVariable" || tokens.reason === "invalidLocale" || tokens.reason === "invalidDateVariable" || tokens.reason === "missingRunDate" ? tokens.reason
        : "invalidPreparedCase";
    return { prepared: false, path: tokens.path, reason, message: tokens.message, ...(tokens.environmentVariable === undefined ? {} : { environmentVariable: tokens.environmentVariable }) };
  }
  return { prepared: true, step: tokens.step, ...(tokens.protectedValues.length === 0 ? {} : { protectedValues: tokens.protectedValues }) };
}

/*
Prepares every step in one case.
---
Inputs: Case-preparation options.
---
Output: Prepared case or a failure.
*/
export function prepareCase(options: PrepareCaseOptions): PrepareCaseResult {
  const prepared: Record<string, unknown> = structuredClone(options.case);
  if (!Array.isArray(prepared.steps)) {
    return {
      prepared: false,
      path: "/steps",
      reason: "invalidPreparedCase",
      message: "Case steps must be an array before preparing variable references.",
    };
  }
  const caseVariables = isRecord(options.case.variables)
    ? options.case.variables as Readonly<Record<string, VariableDefinition>>
    : undefined;
  const protectedValues: string[] = [];
  for (const [stepIndex, step] of prepared.steps.entries()) {
    if (!isRecord(step)) {
      return {
        prepared: false,
        path: `/steps/${stepIndex}`,
        reason: "invalidPreparedCase",
        message: "Case steps must be objects before preparing variable references.",
      };
    }
    const result = prepareCaseStep({
      step,
      stepIndex,
      locale: options.locale,
      ...(options.today === undefined ? {} : { today: options.today }),
      ...(options.environment === undefined ? {} : { environment: options.environment }),
      ...(options.planVariables === undefined ? {} : { planVariables: options.planVariables }),
      ...(caseVariables === undefined ? {} : { caseVariables }),
      ...(options.dataSetVariables === undefined ? {} : { dataSetVariables: options.dataSetVariables }),
    });
    if (!result.prepared) {
      return result;
    }
    prepared.steps[stepIndex] = result.step;
    protectedValues.push(...(result.protectedValues ?? []));
  }
  const validation = validateCase(prepared);
  return validation.valid
    ? { prepared: true, case: prepared, ...(protectedValues.length === 0 ? {} : { protectedValues: [...new Set(protectedValues)] }) }
    : {
        prepared: false,
        path: "/",
        reason: "invalidPreparedCase",
        message: "Prepared case does not satisfy the case schema.",
        issues: validation.issues,
      };
}
