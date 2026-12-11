import { errors } from "playwright";
import type {
  ResultAccessibilityFinding,
  ResultCaseAttempt,
  ResultDiagnostic,
  ResultEffectiveSettings,
  ResultOutcome,
  ResultStep,
} from "@stagehand/result-model";
import { StringAssertionMismatchError } from "../assertions.js";
import { startBrowserRun } from "../browser/run.js";
import type { BrowserRun, BrowserRunSettings, CaseBrowserSession } from "../browser/types.js";
import { executeWithCleanup, PrimaryFailureError } from "./cleanup.js";
import { CancellationError } from "./cancellation.js";
import { LocatorResolutionError } from "../locators.js";
import { resolveAccessibilitySettings } from "../accessibility/settings.js";
import { AccessibilityScanError } from "../accessibility/scan.js";
import { determineCaseOutcome, type CaseOutcome } from "../outcomes/case.js";
import { summarizeRunOutcome, type RunOutcomeCounts } from "../outcomes/run.js";
import {
  CasePreparationError,
  prepareRunForExecution,
  type PreparedRunExecution,
  type PreparedCaseExecution,
  type RunPreparationOptions,
} from "../steps/case.js";
import { StepExecutionError } from "../steps/execute.js";
import type { SoftAssertionFailure } from "../steps/types.js";
import { elapsedMilliseconds, startElapsedTimer, type ElapsedTimer, type MonotonicClock } from "./timing.js";
import { createCaseRetryState, recordRetryCheckpoint, takeCaseRetry } from "./retry-state.js";
import { sendIftttNotification } from "./ifttt.js";

export interface PlanRunOptions extends RunPreparationOptions {
  runSettings?: BrowserRunSettings;
  signal?: AbortSignal;
  clock?: MonotonicClock;
  notificationTransport?: typeof fetch;
}

export interface ExecutedCase {
  caseId: string;
  outcome: CaseOutcome;
  durationMs: number;
  softFailures: readonly SoftAssertionFailure[];
  accessibilityFindings: readonly ResultAccessibilityFinding[];
  effectiveSettings: ResultEffectiveSettings;
  diagnostics: readonly ResultDiagnostic[];
  steps?: readonly ResultStep[];
  attempts?: readonly ResultCaseAttempt[];
}

export interface PlanRunOutcome {
  status: ResultOutcome;
  counts: RunOutcomeCounts;
  durationMs: number;
  cases: readonly ExecutedCase[];
  preflightError?: CasePreparationError;
  operationalError?: unknown;
  operationalDiagnostic?: ResultDiagnostic;
}

const ACTIVE_CASE_LIMIT_MS = 600_000;

class ActiveCaseLimitError extends Error {
  constructor() {
    super("Active case execution exceeded the 10-minute limit.");
    this.name = "ActiveCaseLimitError";
  }
}

/*
Checks whether an execution error is a hard assertion failure.
---
Inputs: Unknown error.
---
Output: True for a recognized hard assertion.
*/
function isHardAssertionFailure(error: unknown): boolean {
  const primaryError = error instanceof PrimaryFailureError ? error.primary : error;
  if (!(primaryError instanceof StepExecutionError)) {
    return false;
  }
  if (primaryError.action !== "assertText" && primaryError.action !== "assertHtml" && primaryError.action !== "assertValue") {
    return false;
  }
  return primaryError.assertionFailure
    || primaryError.cause instanceof StringAssertionMismatchError
    || primaryError.cause instanceof LocatorResolutionError
    || primaryError.cause instanceof errors.TimeoutError;
}

/*
Checks an error chain for an axe scan failure.
---
Inputs: Unknown error.
---
Output: True when a scan error is present.
*/
function hasAccessibilityScanError(error: unknown): boolean {
  if (error instanceof PrimaryFailureError) {
    return hasAccessibilityScanError(error.primary);
  }
  if (error instanceof AccessibilityScanError) {
    return true;
  }
  if (error instanceof StepExecutionError) {
    return hasAccessibilityScanError(error.cause);
  }
  return error instanceof AggregateError && error.errors.some((item) => hasAccessibilityScanError(item));
}

/*
Builds result settings for one executed case.
---
Inputs: Run options, session, and case settings.
---
Output: Safe effective settings.
*/
function getEffectiveSettings(
  options: PlanRunOptions,
  session: CaseBrowserSession | undefined,
  settings: BrowserRunSettings["accessibility"] | undefined,
): ResultEffectiveSettings {
  const accessibility = session?.accessibility ?? resolveAccessibilitySettings(options.runSettings?.accessibility, settings);
  return {
    locale: options.locale,
    accessibility: {
      enabled: accessibility.enabled,
      failOnViolation: accessibility.failOnViolation,
      tags: [...accessibility.tags],
    },
  };
}

/*
Builds a safe diagnostic for one failed case.
---
Inputs: Error and hard-failure flag.
---
Output: A stable diagnostic record.
*/
function getCaseDiagnostic(error: unknown, hardFailure: boolean): ResultDiagnostic {
  const primaryError = error instanceof PrimaryFailureError ? error.primary : error;
  const stepIndex = primaryError instanceof StepExecutionError ? primaryError.stepIndex : undefined;
  if (primaryError instanceof ActiveCaseLimitError) {
    return {
      source: "runner",
      severity: "error",
      code: "runner.infrastructure",
      message: "Active case execution exceeded the 10-minute limit.",
    };
  }
  if (hasAccessibilityScanError(primaryError)) {
    return {
      source: "accessibility",
      severity: "error",
      code: "accessibility.scan",
      message: "Accessibility scanning failed.",
      ...(stepIndex === undefined ? {} : { stepIndex }),
    };
  }
  if (primaryError instanceof StepExecutionError && primaryError.cause instanceof Error && primaryError.cause.name === "ClockTimeConfigurationError") {
    return {
      source: "runner",
      severity: "error",
      code: "browser.action",
      message: "A Plan time zone must be configured for this Wait.",
      stepIndex: primaryError.stepIndex,
    };
  }
  if (primaryError instanceof StepExecutionError && !hardFailure) {
    return {
      source: "runner",
      severity: "error",
      code: "browser.action",
      message: "Browser action failed.",
      stepIndex: primaryError.stepIndex,
    };
  }
  return {
    source: "runner",
    severity: "error",
    code: hardFailure ? "assertion.hard" : "runner.infrastructure",
    message: hardFailure ? "A hard assertion failed." : "Case execution failed.",
    ...(stepIndex === undefined ? {} : { stepIndex }),
  };
}

/*
Builds a safe diagnostic for cleanup after an earlier failure.
---
Inputs: An execution error.
---
Output: Cleanup diagnostic or nothing.
*/
function getCleanupDiagnostic(error: unknown): ResultDiagnostic | undefined {
  if (!(error instanceof PrimaryFailureError)) {
    return undefined;
  }
  const primaryHardFailure = isHardAssertionFailure(error.primary);
  const stepIndex = error.primary instanceof StepExecutionError
    ? error.primary.stepIndex
    : undefined;
  return {
    source: "runner",
    severity: "error",
    code: "cleanup.failure",
    message: primaryHardFailure
      ? "Cleanup failed after a hard assertion failure."
      : "Cleanup failed after a case execution error.",
    ...(stepIndex === undefined ? {} : { stepIndex }),
  };
}

/*
Reports one Case attempt through its configured IFTTT event.
---
Inputs: Prepared Case, environment, attempt outcome, and optional transport.
---
Output: A safe warning when delivery fails, or nothing when it succeeds or is disabled.
*/
async function notifyCaseAttempt(options: {
  prepared: PreparedCaseExecution;
  environment?: Readonly<Record<string, string | undefined>>;
  notificationTransport?: typeof fetch;
  attempt: number;
  outcome: "passed" | "failed" | "error";
}): Promise<ResultDiagnostic | undefined> {
  const configuration = options.prepared.ifttt;
  if (configuration === undefined) {
    return undefined;
  }
  const key = options.environment !== undefined && Object.hasOwn(options.environment, configuration.keyEnv) ? options.environment[configuration.keyEnv] : undefined;
  const sent = typeof key === "string" && key.length > 0 && await sendIftttNotification({
    event: configuration.event,
    key,
    caseId: options.prepared.caseId,
    attempt: options.attempt,
    outcome: options.outcome,
    ...(options.notificationTransport === undefined ? {} : { transport: options.notificationTransport }),
  });
  return sent ? undefined : { source: "notification", severity: "warning", code: "notification.delivery", message: `IFTTT notification for attempt ${options.attempt} could not be delivered.` };
}

/*
Executes a Case with bounded retries and replaces a lost session.
---
Inputs: The prepared Case, session, run signal, and attempt records.
---
Output: Soft failures from the last attempt or its terminal error.
*/
async function executeCaseAttempts(options: {
  prepared: PreparedCaseExecution;
  getSession: () => CaseBrowserSession;
  isSessionAvailable: () => boolean;
  replaceSession: (failure: unknown) => Promise<void>;
  signal?: AbortSignal;
  attempts: ResultCaseAttempt[];
  steps: ResultStep[];
  notificationWarnings: ResultDiagnostic[];
  notificationTime: { milliseconds: number };
  clockWaitTime: { milliseconds: number };
  environment?: Readonly<Record<string, string | undefined>>;
  notificationTransport?: typeof fetch;
  activeTimer: ElapsedTimer;
  clock?: MonotonicClock;
}): Promise<readonly SoftAssertionFailure[]> {
  let state = createCaseRetryState(options.prepared.retryCount);
  let startIndex = 0;
  let retainedFailures: readonly SoftAssertionFailure[] = [];
  while (true) {
    const attemptSteps: ResultStep[] = [];
    let failures: readonly SoftAssertionFailure[] = [];
    let error: unknown;
    try {
      failures = await options.getSession().executeSteps(options.prepared.caseId, options.prepared.steps, options.prepared.stepIdentities, options.prepared.protectedValues, (step) => {
        attemptSteps.push(step);
        if (step.outcome === "passed" && options.prepared.steps[step.index]?.action === "retryCheckpoint") {
          state = recordRetryCheckpoint(state, step.index);
        }
      }, startIndex, options.signal, (milliseconds) => { options.clockWaitTime.milliseconds += milliseconds; });
    } catch (caught) {
      error = caught;
      if (caught instanceof StepExecutionError) {
        failures = caught.softFailures ?? [];
      }
    }
    options.steps.splice(0, options.steps.length, ...options.steps.filter((step) => step.index < startIndex), ...attemptSteps);
    if (error instanceof CancellationError) {
      throw error;
    }
    failures = [...retainedFailures, ...failures];
    if (elapsedMilliseconds(options.activeTimer, options.clock) - options.notificationTime.milliseconds - options.clockWaitTime.milliseconds >= ACTIVE_CASE_LIMIT_MS) {
      error = new ActiveCaseLimitError();
    }
    const hardFailure = error !== undefined && isHardAssertionFailure(error);
    const outcome = error === undefined ? (failures.length === 0 ? "passed" : "failed") : (hardFailure ? "failed" : "error");
    const attemptDiagnostics: ResultDiagnostic[] = error === undefined ? [] : [getCaseDiagnostic(error, hardFailure)];
    if (options.prepared.ifttt !== undefined) {
      const notificationTimer = startElapsedTimer(options.clock);
      const currentSession = options.getSession();
      const notificationOutcome = outcome === "passed" && currentSession.accessibility.failOnViolation && currentSession.getAccessibilityFindings().length > 0 ? "failed" : outcome;
      const diagnostic = await notifyCaseAttempt({
        prepared: options.prepared,
        attempt: options.attempts.length + 1,
        outcome: notificationOutcome,
        ...(options.environment === undefined ? {} : { environment: options.environment }),
        ...(options.notificationTransport === undefined ? {} : { notificationTransport: options.notificationTransport }),
      });
      options.notificationTime.milliseconds += elapsedMilliseconds(notificationTimer, options.clock);
      if (diagnostic !== undefined) {
        options.notificationWarnings.push(diagnostic);
        attemptDiagnostics.push(diagnostic);
      }
    }
    options.attempts.push({ startIndex, outcome, steps: attemptSteps, diagnostics: attemptDiagnostics });
    if (error instanceof ActiveCaseLimitError) {
      throw error;
    }
    if (outcome === "passed") {
      return failures;
    }
    const sessionAvailable = state.retriesRemaining === 0 || options.signal?.aborted ? true : options.isSessionAvailable();
    const retry = state.retriesRemaining === 0 || options.signal?.aborted || (error !== undefined && (!(error instanceof StepExecutionError) || (sessionAvailable && hasAccessibilityScanError(error)))) ? undefined : takeCaseRetry(state, sessionAvailable);
    if (retry === undefined) {
      if (error !== undefined) {
        throw error;
      }
      return failures;
    }
    state = retry.state;
    startIndex = retry.startIndex;
    retainedFailures = failures.filter((failure) => failure.stepIndex < startIndex);
    if (!sessionAvailable) {
      await options.replaceSession(error ?? new Error("The browser session was lost."));
      if (options.signal?.aborted) {
        throw new CancellationError();
      }
    }
  }
}

/*
Builds the in-memory result for a whole run.
---
Inputs: Cases, duration, status facts, and diagnostics.
---
Output: A plan-run outcome.
*/
function createOutcome(options: {
  cases: readonly ExecutedCase[];
  durationMs: number;
  cancelled: boolean;
  operationalError?: unknown;
  preflightError?: CasePreparationError;
  operationalDiagnostic?: ResultDiagnostic;
}): PlanRunOutcome {
  const summary = summarizeRunOutcome({
    caseOutcomes: options.cases.map((entry) => entry.outcome.status),
    cancelled: options.cancelled,
    operationalError: options.operationalError !== undefined || options.preflightError !== undefined,
  });
  return {
    status: summary.status,
    counts: summary.counts,
    durationMs: options.durationMs,
    cases: options.cases,
    ...(options.preflightError === undefined ? {} : { preflightError: options.preflightError }),
    ...(options.operationalError === undefined ? {} : { operationalError: options.operationalError }),
    ...(options.operationalDiagnostic === undefined ? {} : { operationalDiagnostic: options.operationalDiagnostic }),
  };
}

/*
Prepares and runs selected cases sequentially.
---
Inputs: Plan-run options.
---
Output: An in-memory run outcome.
*/
export async function executePlanRun(options: PlanRunOptions): Promise<PlanRunOutcome> {
  const timer = startElapsedTimer(options.clock);
  let prepared: PreparedRunExecution;
  try {
    prepared = prepareRunForExecution(options);
  } catch (error) {
    if (error instanceof CasePreparationError) {
      return createOutcome({
        cases: [],
        durationMs: elapsedMilliseconds(timer, options.clock),
        cancelled: false,
        preflightError: error,
      });
    }
    return createOutcome({
      cases: [],
      durationMs: elapsedMilliseconds(timer, options.clock),
      cancelled: false,
      operationalError: error,
    });
  }
  if (options.signal?.aborted) {
    return createOutcome({
      cases: [],
      durationMs: elapsedMilliseconds(timer, options.clock),
      cancelled: true,
    });
  }
  let run: BrowserRun;
  try {
    run = await startBrowserRun({ ...options.runSettings, locale: options.locale });
  } catch (error) {
    return createOutcome({
      cases: [],
      durationMs: elapsedMilliseconds(timer, options.clock),
      cancelled: false,
      operationalError: error,
    });
  }
  const cases: ExecutedCase[] = [];
  let cancelled = false;
  let operationalError: unknown;
  let operationalDiagnostic: ResultDiagnostic | undefined;
  try {
    for (const preparedCase of prepared.cases) {
      if (options.signal?.aborted) {
        cancelled = true;
        break;
      }
      let caseTimer: ElapsedTimer | undefined;
      let activeDurationMs = 0;
      let softFailures: readonly SoftAssertionFailure[] = [];
      const steps: ResultStep[] = [];
      const attempts: ResultCaseAttempt[] = [];
      const notificationWarnings: ResultDiagnostic[] = [];
      const notificationTime = { milliseconds: 0 };
      const clockWaitTime = { milliseconds: 0 };
      let accessibilityFindings: readonly ResultAccessibilityFinding[] = [];
      let hardFailure = false;
      let caseOperationalError = false;
      let caseError: unknown;
      let cleanupDiagnostic: ResultDiagnostic | undefined;
      let session: CaseBrowserSession | undefined;
      const earlierFindings: ResultAccessibilityFinding[] = [];
      try {
        const createdSession = await run.createCaseSession(preparedCase.settings);
        session = createdSession;
        const activeTimer = startElapsedTimer(options.clock);
        caseTimer = activeTimer;
        softFailures = await executeWithCleanup(
          async () => {
            let failures: readonly SoftAssertionFailure[] = [];
            try {
              failures = await executeCaseAttempts({
                prepared: preparedCase,
                getSession: () => {
                  if (session === undefined) {
                    throw new Error("The Case session is unavailable.");
                  }
                  return session;
                },
                isSessionAvailable: () => session !== undefined && !session.page.isClosed() && run.isConnected(),
                replaceSession: async (failure) => {
                  const previous = session;
                  if (previous === undefined) {
                    throw new Error("The Case session is unavailable.");
                  }
                  earlierFindings.push(...previous.getAccessibilityFindings());
                  session = undefined;
                  try {
                    await previous.close();
                  } catch (cleanupError) {
                    throw new PrimaryFailureError(failure, cleanupError);
                  }
                  if (options.signal?.aborted) {
                    throw new CancellationError();
                  }
                  if (!run.isConnected()) {
                    try {
                      await run.close();
                    } catch (cleanupError) {
                      throw new PrimaryFailureError(failure, cleanupError);
                    }
                    run = await startBrowserRun({ ...options.runSettings, locale: options.locale });
                  }
                  if (options.signal?.aborted) {
                    throw new CancellationError();
                  }
                  session = await run.createCaseSession(preparedCase.settings);
                },
                ...(options.signal === undefined ? {} : { signal: options.signal }),
                ...(options.clock === undefined ? {} : { clock: options.clock }),
                activeTimer,
                attempts,
                steps,
                notificationWarnings,
                notificationTime,
                clockWaitTime,
                ...(options.environment === undefined ? {} : { environment: options.environment }),
                ...(options.notificationTransport === undefined ? {} : { notificationTransport: options.notificationTransport }),
              });
            } finally {
              activeDurationMs = Math.max(0, Math.round(elapsedMilliseconds(activeTimer, options.clock) - notificationTime.milliseconds));
            }
            if (activeDurationMs - clockWaitTime.milliseconds >= ACTIVE_CASE_LIMIT_MS) {
              throw new ActiveCaseLimitError();
            }
            return failures;
          },
          async () => {
            if (session !== undefined) {
              await session.close();
            }
          },
        );
        accessibilityFindings = [...earlierFindings, ...(session?.getAccessibilityFindings() ?? [])];
        cases.push({
          caseId: preparedCase.caseId,
          outcome: determineCaseOutcome({
            softFailureCount: softFailures.length,
            hardFailure: false,
            accessibilityFindingCount: accessibilityFindings.length,
            failOnViolation: (session ?? createdSession).accessibility.failOnViolation,
            operationalError: false,
            cancelled: false,
          }),
          durationMs: activeDurationMs,
          softFailures,
          steps,
          ...(preparedCase.retryCount > 0 || attempts.length > 1 ? { attempts } : {}),
          accessibilityFindings,
          effectiveSettings: getEffectiveSettings(options, session ?? createdSession, preparedCase.settings?.accessibility),
          diagnostics: notificationWarnings,
        });
        continue;
      } catch (error) {
        if (error instanceof CancellationError) {
          cancelled = true;
          cases.push({
            caseId: preparedCase.caseId,
            outcome: determineCaseOutcome({ softFailureCount: 0, hardFailure: false, accessibilityFindingCount: earlierFindings.length, failOnViolation: false, operationalError: false, cancelled: true }),
            durationMs: activeDurationMs,
            softFailures,
            steps,
            ...(preparedCase.retryCount > 0 || attempts.length > 1 ? { attempts } : {}),
            accessibilityFindings: [...earlierFindings, ...(session?.getAccessibilityFindings() ?? [])],
            effectiveSettings: getEffectiveSettings(options, session, preparedCase.settings?.accessibility),
            diagnostics: notificationWarnings,
          });
          break;
        }
        if (attempts.length === 0) {
          const diagnostic = await notifyCaseAttempt({
            prepared: preparedCase,
            attempt: 1,
            outcome: "error",
            ...(options.environment === undefined ? {} : { environment: options.environment }),
            ...(options.notificationTransport === undefined ? {} : { notificationTransport: options.notificationTransport }),
          });
          if (diagnostic !== undefined) {
            notificationWarnings.push(diagnostic);
          }
        }
        caseError = error;
        hardFailure = isHardAssertionFailure(error);
        caseOperationalError = error instanceof PrimaryFailureError || !hardFailure;
        cleanupDiagnostic = getCleanupDiagnostic(error);
        if (caseOperationalError) {
          operationalError ??= error;
          operationalDiagnostic ??= cleanupDiagnostic ?? getCaseDiagnostic(error, hardFailure);
        }
      }
      accessibilityFindings = [...earlierFindings, ...(session?.getAccessibilityFindings() ?? [])];
      cases.push({
        caseId: preparedCase.caseId,
        outcome: determineCaseOutcome({
          softFailureCount: softFailures.length,
          hardFailure,
          accessibilityFindingCount: accessibilityFindings.length,
          failOnViolation: false,
          operationalError: caseOperationalError,
          cancelled: false,
        }),
        durationMs: activeDurationMs,
        softFailures,
        steps,
        ...(preparedCase.retryCount > 0 || attempts.length > 1 ? { attempts } : {}),
        accessibilityFindings,
        effectiveSettings: getEffectiveSettings(options, session, preparedCase.settings?.accessibility),
        diagnostics: [
          getCaseDiagnostic(caseError, hardFailure),
          ...(cleanupDiagnostic === undefined ? [] : [cleanupDiagnostic]),
          ...notificationWarnings,
        ],
      });
    }
  } catch (error) {
    if (error instanceof CancellationError) {
      cancelled = true;
    } else {
      operationalError ??= error;
    }
  }
  try {
    await run.close();
  } catch (error) {
    operationalError ??= error;
  }
  return createOutcome({
    cases,
    durationMs: elapsedMilliseconds(timer, options.clock),
    cancelled,
    ...(operationalError === undefined ? {} : { operationalError }),
    ...(operationalDiagnostic === undefined ? {} : { operationalDiagnostic }),
  });
}
