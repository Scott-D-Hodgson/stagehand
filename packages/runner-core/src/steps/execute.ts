import { errors, type Page } from "playwright";
import { LocatorResolutionError } from "../locators.js";
import { executeWaitList } from "../waits.js";
import {
  StringAssertionMismatchError,
  executeStringAssertion,
  checkAssociatedLabel,
  resolveExpectedValue,
} from "../assertions.js";
import { executeNavigation } from "../actions/navigation.js";
import { executeClick } from "../actions/interactions/click.js";
import { executeType } from "../actions/interactions/type.js";
import { executeFill } from "../actions/interactions/fill.js";
import { executeSelectOption } from "../actions/interactions/select-option.js";
import { redactEvidence, type ResultOutcome, type ResultStep } from "@stagehand/result-model";
import { elapsedMilliseconds, startElapsedTimer } from "../execution/timing.js";
import type { StepExecutionIdentity } from "./case.js";
import type { ExecutableStep, SoftAssertionFailure } from "./types.js";
import { CancellationError, throwIfCancelled } from "../execution/cancellation.js";

export class StepExecutionError extends Error {
  caseId: string;
  stepIndex: number;
  action: string;
  caseStepIndex?: number;
  sharedStepId?: string;
  sharedStepIndex?: number;
  assertionFailure: boolean;
  softFailures?: readonly SoftAssertionFailure[];
  constructor(caseId: string, stepIndex: number, action: string, cause: unknown, identity?: StepExecutionIdentity, assertionFailure = false) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Case "${caseId}", step ${stepIndex} (${action}) failed: ${detail}`, { cause });
    this.name = "StepExecutionError";
    this.caseId = caseId;
    this.stepIndex = stepIndex;
    this.action = action;
    this.assertionFailure = assertionFailure;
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

/*
Copies an error message with protected values hidden.
---
Inputs: Cause and protected values.
---
Output: Original or redacted cause.
*/
function redactCause(cause: unknown, protectedValues: readonly string[]): unknown {
  if (protectedValues.length === 0) {
    return cause;
  }
  const detail = cause instanceof Error ? cause.message : String(cause);
  const redacted = new Error(redactEvidence(detail, protectedValues));
  if (cause instanceof Error) {
    redacted.name = cause.name;
  }
  return redacted;
}

/*
Dispatches prepared case steps in order.
---
Inputs: Page, case identity, steps, locale, scan callback, and protected values.
---
Output: Soft failures or a step error.
*/
export async function executeCaseSteps(options: {
  page: Page;
  caseId: string;
  steps: readonly ExecutableStep[];
  locale: string;
  defaultTimeout: number;
  afterStep: (stepIndex: number) => Promise<void>;
  stepIdentities?: readonly StepExecutionIdentity[];
  protectedValues?: readonly string[];
  onStep?: (step: ResultStep) => void;
  startIndex?: number;
  signal?: AbortSignal;
  planTimeZone?: string;
  onClockWaitElapsed?: (milliseconds: number) => void;
}): Promise<SoftAssertionFailure[]> {
  const protectedValues = options.protectedValues ?? [];
  const waitOptions = {
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.planTimeZone === undefined ? {} : { planTimeZone: options.planTimeZone }),
    ...(options.onClockWaitElapsed === undefined ? {} : { onClockWaitElapsed: options.onClockWaitElapsed }),
  };
  if (!Array.isArray(options.steps)) {
    throw new TypeError("Case steps must be an array.");
  }
  const softFailures: SoftAssertionFailure[] = [];
  for (let stepIndex = options.startIndex ?? 0; stepIndex < options.steps.length; stepIndex += 1) {
    throwIfCancelled(options.signal);
    const step = options.steps[stepIndex]!;
    const identity = options.stepIdentities?.[stepIndex];
    const action = (step as { action?: unknown }).action;
    const timer = startElapsedTimer();
    const initialFailureCount = softFailures.length;
    let outcome: ResultOutcome = "passed";
    let hardAssertionFailed = false;
    try {
      try {
        switch (step.action) {
          case "retryCheckpoint":
            break;
          case "navigate":
            await executeWaitList(options.page, step.before ?? [], waitOptions);
            await executeNavigation(options.page, `${step.protocol}${step.url}`, {
              timeout: step.timeout ?? options.defaultTimeout,
            });
            await executeWaitList(options.page, step.after ?? [], waitOptions);
            break;
          case "click":
            await executeWaitList(options.page, step.before ?? [], waitOptions);
            await executeClick(options.page, step.locator, {
              timeout: step.timeout ?? options.defaultTimeout,
              scrollIntoView: step.scrollIntoView,
            });
            await executeWaitList(options.page, step.after ?? [], waitOptions);
            break;
          case "type":
            await executeWaitList(options.page, step.before ?? [], waitOptions);
            await executeType(options.page, step.locator, step.text, {
              timeout: step.timeout ?? options.defaultTimeout,
              scrollIntoView: step.scrollIntoView,
            });
            await executeWaitList(options.page, step.after ?? [], waitOptions);
            break;
          case "fill":
            await executeWaitList(options.page, step.before ?? [], waitOptions);
            await executeFill(options.page, step.locator, step.value, {
              timeout: step.timeout ?? options.defaultTimeout,
              scrollIntoView: step.scrollIntoView,
            });
            await executeWaitList(options.page, step.after ?? [], waitOptions);
            break;
          case "selectOption":
            await executeWaitList(options.page, step.before ?? [], waitOptions);
            await executeSelectOption(
              options.page,
              step.locator,
              typeof step.value === "string"
                ? { value: step.value }
                : { label: step.label as string },
              {
                timeout: step.timeout ?? options.defaultTimeout,
                scrollIntoView: step.scrollIntoView,
              },
            );
            await executeWaitList(options.page, step.after ?? [], waitOptions);
            break;
          case "assertText":
          case "assertHtml":
          case "assertValue": {
            const timeout = step.timeout ?? options.defaultTimeout;
            await executeWaitList(options.page, step.before ?? [], waitOptions);
            const deadline = performance.now() + timeout;
            try {
              await executeStringAssertion({
                page: options.page,
                definition: step.locator,
                expected: step.expected,
                locale: options.locale,
                timeout,
                action: step.action,
              });
            } catch (error) {
              if (
                step.soft === true &&
                (error instanceof StringAssertionMismatchError ||
                  error instanceof LocatorResolutionError ||
                  error instanceof errors.TimeoutError)
              ) {
                const expectedText = resolveExpectedValue(step.expected, options.locale);
                softFailures.push(redactEvidence({
                  caseId: options.caseId,
                  stepIndex,
                  action: step.action,
                  ...(identity?.caseStepIndex === undefined ? {} : { caseStepIndex: identity.caseStepIndex }),
                  ...(identity?.sharedStepId === undefined ? {} : { sharedStepId: identity.sharedStepId }),
                  ...(identity?.sharedStepIndex === undefined ? {} : { sharedStepIndex: identity.sharedStepIndex }),
                  expected: expectedText,
                  ...(error instanceof StringAssertionMismatchError ? { actual: error.actual } : {}),
                  message: error.message,
                }, protectedValues));
              } else {
                throw error;
              }
            }
            if (step.action === "assertValue" && step.associatedLabel !== undefined) {
              const failure = await checkAssociatedLabel({
                page: options.page,
                definition: step.locator,
                expected: step.associatedLabel,
                locale: options.locale,
                deadline,
              });
              if (failure) {
                softFailures.push(redactEvidence({
                  caseId: options.caseId,
                  stepIndex,
                  action: step.action,
                  check: "associatedLabel",
                  ...(identity?.caseStepIndex === undefined ? {} : { caseStepIndex: identity.caseStepIndex }),
                  ...(identity?.sharedStepId === undefined ? {} : { sharedStepId: identity.sharedStepId }),
                  ...(identity?.sharedStepIndex === undefined ? {} : { sharedStepIndex: identity.sharedStepIndex }),
                  ...failure,
                }, protectedValues));
              }
            }
            await executeWaitList(options.page, step.after ?? [], waitOptions);
            break;
          }
          default:
            throw new TypeError(
              `Action "${String((step as { action?: unknown }).action)}" is not supported by this step executor.`,
            );
        }
      } catch (error) {
        if (error instanceof CancellationError) {
          throw error;
        }
        if (
          (action === "assertText" || action === "assertHtml" || action === "assertValue") &&
          (error instanceof StringAssertionMismatchError || error instanceof LocatorResolutionError || error instanceof errors.TimeoutError)
        ) {
          try {
            await options.afterStep(stepIndex);
          } catch (scanError) {
            throw new StepExecutionError(options.caseId, stepIndex, String(action), redactCause(new AggregateError([error, scanError], "Assertion and accessibility scan failed."), protectedValues), identity);
          }
        }
        const assertionFailure = (action === "assertText" || action === "assertHtml" || action === "assertValue")
          && (error instanceof StringAssertionMismatchError || error instanceof LocatorResolutionError || error instanceof errors.TimeoutError);
        throw new StepExecutionError(options.caseId, stepIndex, String(action), redactCause(error, protectedValues), identity, assertionFailure);
      }
      try {
        if (action !== "retryCheckpoint") {
          await options.afterStep(stepIndex);
        }
      } catch (error) {
        throw new StepExecutionError(options.caseId, stepIndex, String(action), redactCause(error, protectedValues), identity);
      }
    } catch (error) {
      if (error instanceof StepExecutionError && softFailures.length > 0) {
        error.softFailures = [...softFailures];
      }
      hardAssertionFailed = error instanceof StepExecutionError && error.assertionFailure;
      outcome = error instanceof CancellationError ? "cancelled" : hardAssertionFailed ? "failed" : "error";
      throw error;
    } finally {
      const failures = softFailures.slice(initialFailureCount);
      if (outcome === "passed" && failures.length > 0) {
        outcome = "failed";
      }
      options.onStep?.({
        index: stepIndex,
        outcome,
        durationMs: elapsedMilliseconds(timer),
        assertions: [
          ...failures.map((failure) => ({ mode: "soft" as const, outcome: "failed" as const, message: failure.message })),
          ...(hardAssertionFailed ? [{ mode: "hard" as const, outcome: "failed" as const, message: "A hard assertion failed." }] : []),
        ],
        diagnostics: [],
      });
    }
  }
  return softFailures;
}
