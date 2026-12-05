import {
  prepareCaseSharedSteps,
  selectCaseDataSet,
  type NamedDataSet,
  type SharedSteps,
  type VariableDefinition,
} from "@stagehand/plan-schema";
import type { ExecutableStep } from "./types.js";
import type { CaseSettings } from "../browser/types.js";

export interface CaseExecutionOptions {
  case: Readonly<Record<string, unknown>>;
  today?: string;
  planVariables?: Readonly<Record<string, VariableDefinition>>;
  dataSets?: readonly NamedDataSet[];
  selectedDataSet?: string;
  sharedSteps?: SharedSteps;
  environment?: Readonly<Record<string, string | undefined>>;
}

export interface RunCaseSelection {
  case: Readonly<Record<string, unknown>>;
  selectedDataSet?: string;
  settings?: CaseSettings;
}

export interface RunPreparationOptions {
  cases: readonly RunCaseSelection[];
  locale: string;
  today?: string;
  planVariables?: Readonly<Record<string, VariableDefinition>>;
  dataSets?: readonly NamedDataSet[];
  sharedSteps?: SharedSteps;
  environment?: Readonly<Record<string, string | undefined>>;
}

export interface StepExecutionIdentity {
  caseStepIndex: number;
  sharedStepId?: string;
  sharedStepIndex?: number;
}

export class CasePreparationError extends Error {
  caseId: string;
  path: string;
  reason: "invalidCaseSteps" | "invalidLocale" | "invalidPreparedCase" | "missingVariable" | "nestedSharedSteps" | "unknownDataSet" | "unknownSharedSteps" | "unresolvedProtectedValue" | "invalidDateVariable" | "missingRunDate" | "unsupportedNotificationPolicy" | "unsupportedRetryPolicy";
  issues?: ReadonlyArray<{ path: string; keyword: string; message: string }>;
  environmentVariable?: string;
  caseStepIndex?: number;
  sharedStepId?: string;
  sharedStepIndex?: number;
  constructor(
    caseId: string,
    path: string,
    reason: "invalidCaseSteps" | "invalidLocale" | "invalidPreparedCase" | "missingVariable" | "nestedSharedSteps" | "unknownDataSet" | "unknownSharedSteps" | "unresolvedProtectedValue" | "invalidDateVariable" | "missingRunDate" | "unsupportedNotificationPolicy" | "unsupportedRetryPolicy",
    message: string,
    issues?: ReadonlyArray<{ path: string; keyword: string; message: string }>,
    identity?: StepExecutionIdentity,
    environmentVariable?: string,
  ) {
    super(`Case "${caseId}" could not be prepared at ${path}: ${message}`);
    this.name = "CasePreparationError";
    this.caseId = caseId;
    this.path = path;
    this.reason = reason;
    if (issues !== undefined) {
      this.issues = issues;
    }
    if (environmentVariable !== undefined) {
      this.environmentVariable = environmentVariable;
    }
    if (identity !== undefined) {
      this.caseStepIndex = identity.caseStepIndex;
      if (identity.sharedStepId !== undefined) {
        this.sharedStepId = identity.sharedStepId;
      }
      if (identity.sharedStepIndex !== undefined) {
        this.sharedStepIndex = identity.sharedStepIndex;
      }
    }
  }
}

export interface PreparedCaseExecution {
  caseId: string;
  steps: readonly ExecutableStep[];
  stepIdentities: readonly StepExecutionIdentity[];
  protectedValues: readonly string[];
  retryCount: number;
  ifttt?: { event: string; keyEnv: string };
  settings?: CaseSettings;
}

export interface PreparedRunExecution {
  cases: readonly PreparedCaseExecution[];
}

/*
Reads a case ID or supplies a safe fallback.
---
Inputs: A case value.
---
Output: Case ID string.
*/
function getCaseId(value: Readonly<Record<string, unknown>>): string {
  return typeof value.id === "string" ? value.id : "unknown";
}

/*
Captures the machine's local calendar date for a run.
---
Inputs: A date, defaulting to the current time.
---
Output: Local date in YYYY-MM-DD form.
*/
export function getLocalRunDate(date: Date = new Date()): string {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/*
Prepares one case before browser work starts.
---
Inputs: Case options and locale.
---
Output: Prepared case execution data.
*/
export function prepareCaseForExecution(
  options: CaseExecutionOptions,
  locale: string,
  allowRetry = false,
): PreparedCaseExecution {
  const selection = selectCaseDataSet({
    case: options.case,
    dataSets: options.dataSets ?? [],
    ...(options.selectedDataSet === undefined ? {} : { selectedDataSet: options.selectedDataSet }),
  });
  if (!selection.selected) {
    throw new CasePreparationError(
      getCaseId(options.case),
      options.selectedDataSet === undefined ? "/dataSets/default" : "/dataSetSelection",
      selection.reason,
      selection.message,
    );
  }
  const prepared = prepareCaseSharedSteps({
    case: options.case,
    locale,
    today: options.today ?? getLocalRunDate(),
    sharedSteps: options.sharedSteps ?? {},
    ...(options.environment === undefined ? {} : { environment: options.environment }),
    ...(options.planVariables === undefined ? {} : { planVariables: options.planVariables }),
    ...(selection.variables === undefined ? {} : { dataSetVariables: selection.variables }),
  });
  if (!prepared.prepared) {
    throw new CasePreparationError(
      getCaseId(options.case),
      prepared.path,
      prepared.reason,
      prepared.message,
      prepared.issues,
      prepared.caseStepIndex === undefined
        ? undefined
        : {
            caseStepIndex: prepared.caseStepIndex,
            ...(prepared.sharedStepId === undefined ? {} : { sharedStepId: prepared.sharedStepId }),
            ...(prepared.sharedStepIndex === undefined ? {} : { sharedStepIndex: prepared.sharedStepIndex }),
          },
      prepared.environmentVariable,
    );
  }
  const settings = prepared.case.settings;
  const notifications = settings !== null && typeof settings === "object" && "notifications" in settings ? settings.notifications : undefined;
  const ifttt = notifications !== null && typeof notifications === "object" && "ifttt" in notifications ? notifications.ifttt : undefined;
  if (!allowRetry && ifttt !== undefined) {
    throw new CasePreparationError(getCaseId(options.case), "/settings/notifications", "unsupportedNotificationPolicy", "Case notifications require plan execution.");
  }
  if (!allowRetry && settings !== null && typeof settings === "object" && "retryCount" in settings && settings.retryCount !== 0) {
    throw new CasePreparationError(getCaseId(options.case), "/settings/retryCount", "unsupportedRetryPolicy", "Case retries are not supported by the runner yet.");
  }
  const checkpoint = prepared.steps.find((entry) => entry.step.action === "retryCheckpoint");
  if (!allowRetry && checkpoint !== undefined) {
    const path = checkpoint.sharedStepId === undefined
      ? `/steps/${checkpoint.caseStepIndex}/action`
      : `/sharedSteps/${checkpoint.sharedStepId.replace(/~/g, "~0").replace(/\//g, "~1")}/${checkpoint.sharedStepIndex}/action`;
    throw new CasePreparationError(getCaseId(options.case), path, "unsupportedRetryPolicy", "Retry checkpoints are not supported by the runner yet.", undefined, checkpoint);
  }
  return {
    caseId: getCaseId(prepared.case),
    retryCount: settings !== null && typeof settings === "object" && "retryCount" in settings && typeof settings.retryCount === "number" ? settings.retryCount : 0,
    ...(ifttt !== null && typeof ifttt === "object" && "event" in ifttt && typeof ifttt.event === "string" && "keyEnv" in ifttt && typeof ifttt.keyEnv === "string" ? { ifttt: { event: ifttt.event, keyEnv: ifttt.keyEnv } } : {}),
    steps: prepared.case.steps as ExecutableStep[],
    protectedValues: prepared.protectedValues ?? [],
    stepIdentities: prepared.steps.map((step) => ({
      caseStepIndex: step.caseStepIndex,
      ...(step.sharedStepId === undefined ? {} : { sharedStepId: step.sharedStepId }),
      ...(step.sharedStepIndex === undefined ? {} : { sharedStepIndex: step.sharedStepIndex }),
    })),
  };
}

/*
Prepares all selected cases before browser startup.
---
Inputs: Run preparation options.
---
Output: Prepared run data.
*/
export function prepareRunForExecution(options: RunPreparationOptions): PreparedRunExecution {
  const today = options.today ?? getLocalRunDate();
  return {
    cases: options.cases.map((selection) => {
      const prepared = prepareCaseForExecution({
        case: selection.case,
        today,
        ...(selection.selectedDataSet === undefined ? {} : { selectedDataSet: selection.selectedDataSet }),
        ...(options.planVariables === undefined ? {} : { planVariables: options.planVariables }),
        ...(options.dataSets === undefined ? {} : { dataSets: options.dataSets }),
        ...(options.sharedSteps === undefined ? {} : { sharedSteps: options.sharedSteps }),
        ...(options.environment === undefined ? {} : { environment: options.environment }),
      }, options.locale, true);
      return {
        ...prepared,
        ...(selection.settings === undefined ? {} : { settings: selection.settings }),
      };
    }),
  };
}
