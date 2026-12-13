import { errors, type Page } from "playwright";
import { DEFAULT_WAIT_TIMEOUT, LOCATOR_RETRY_DELAY } from "./defaults.js";
import { createLocator, type LocatorDefinition } from "./locators.js";
import { calculateClockTimeDelay } from "./execution/clock-time.js";
import { CancellationError, throwIfCancelled } from "./execution/cancellation.js";
import type { CssLocatorWait, XPathLocatorWait, RoleLocatorWait, LabelLocatorWait } from "@stagehand/plan-schema";

export type WaitDefinition =
  | CssLocatorWait | XPathLocatorWait | RoleLocatorWait | LabelLocatorWait
  | { waitForState: "domcontentloaded" | "networkidle"; timeout?: number }
  | { delay: number; timeout?: number }
  | { waitUntil: string; timeZone?: "local" | "plan"; past?: "immediate" | "nextDay" };

export interface WaitExecutionOptions {
  signal?: AbortSignal;
  planTimeZone?: string;
  onClockWaitElapsed?: (milliseconds: number) => void;
}

export class WaitExecutionError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "WaitExecutionError";
  }
}

/*
Stops awaiting a browser operation promptly when a run is cancelled.
---
Inputs: An operation and optional run cancellation signal.
---
Output: The operation result or a cancellation error.
*/
async function waitWithCancellation<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  throwIfCancelled(signal);
  if (signal === undefined) {
    return operation();
  }
  let rejectCancellation: (() => void) | undefined;
  const cancelled = new Promise<never>((_resolve, reject) => {
    rejectCancellation = () => reject(new CancellationError());
    signal.addEventListener("abort", rejectCancellation, { once: true });
  });
  try {
    throwIfCancelled(signal);
    return await Promise.race([operation(), cancelled]);
  } finally {
    if (rejectCancellation !== undefined) {
      signal.removeEventListener("abort", rejectCancellation);
    }
  }
}

/*
Waits asynchronously for a duration and honours cancellation.
---
Inputs: A duration and optional run cancellation signal.
---
Output: Completion or a cancellation error.
*/
async function waitForDuration(milliseconds: number, signal?: AbortSignal): Promise<void> {
  throwIfCancelled(signal);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: (() => void) | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      timer = setTimeout(resolve, milliseconds);
      cancel = () => reject(new CancellationError());
      signal?.addEventListener("abort", cancel, { once: true });
      if (signal?.aborted) {
        cancel();
      }
    });
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    if (cancel !== undefined) {
      signal?.removeEventListener("abort", cancel);
    }
  }
}

/*
Chooses and checks one wait timeout.
---
Inputs: Optional timeout value.
---
Output: A positive timeout.
*/
function getWaitTimeout(timeout: number | undefined): number {
  const effectiveTimeout = timeout ?? DEFAULT_WAIT_TIMEOUT;
  if (!Number.isInteger(effectiveTimeout) || effectiveTimeout < 1) {
    throw new RangeError("Wait timeout must be a positive integer in milliseconds.");
  }
  return effectiveTimeout;
}

/*
Waits until a locator has exactly one match.
---
Inputs: Page, locator, and timeout.
---
Output: Completes when unique or throws.
*/
async function waitForUniqueLocator(
  page: Page,
  definition: LocatorDefinition,
  timeout: number,
  signal?: AbortSignal,
): Promise<void> {
  const locator = createLocator(page, definition);
  const deadline = performance.now() + timeout;
  while (true) {
    const matchCount = await waitWithCancellation(() => locator.count(), signal);
    if (matchCount > 1) {
      throw new WaitExecutionError(
        `Locator wait matched ${matchCount} elements; exactly one match is required.`,
      );
    }
    if (matchCount === 1) {
      return;
    }
    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      break;
    }
    await waitWithCancellation(() => page.waitForTimeout(Math.min(LOCATOR_RETRY_DELAY, remaining)), signal);
  }
  throw new WaitExecutionError(
    `Locator wait did not find an element within ${timeout} milliseconds.`,
  );
}

/*
Runs one configured wait.
---
Inputs: Page and wait definition.
---
Output: Completes when that wait finishes.
*/
async function executeWaitItem(page: Page, wait: WaitDefinition, options: WaitExecutionOptions): Promise<void> {
  if ("waitUntil" in wait) {
    const milliseconds = calculateClockTimeDelay({ time: wait.waitUntil, ...(wait.timeZone === undefined ? {} : { zone: wait.timeZone }), ...(wait.past === undefined ? {} : { past: wait.past }), ...(options.planTimeZone === undefined ? {} : { planTimeZone: options.planTimeZone }) });
    const started = performance.now();
    try {
      await waitForDuration(milliseconds, options.signal);
    } finally {
      options.onClockWaitElapsed?.(performance.now() - started);
    }
    return;
  }
  if ("waitFor" in wait) {
    await waitForUniqueLocator(page, wait.waitFor, getWaitTimeout(wait.timeout), options.signal);
    return;
  }
  if ("waitForState" in wait) {
    const timeout = getWaitTimeout(wait.timeout);
    try {
      await waitWithCancellation(() => page.waitForLoadState(wait.waitForState, { timeout }), options.signal);
    } catch (error) {
      if (error instanceof errors.TimeoutError) {
        throw new WaitExecutionError(
          `Waiting for page state "${wait.waitForState}" exceeded ${timeout} milliseconds.`,
          error,
        );
      }
      throw error;
    }
    return;
  }
  const timeout = getWaitTimeout(wait.timeout);
  if (!Number.isInteger(wait.delay) || wait.delay < 1 || wait.delay > 30_000) {
    throw new RangeError("Wait delay must be an integer from 1 to 30000 milliseconds.");
  }
  if (wait.delay > timeout) {
    if (options.signal === undefined) await page.waitForTimeout(timeout);
    else await waitForDuration(timeout, options.signal);
    throw new WaitExecutionError(
      `Fixed delay of ${wait.delay} milliseconds exceeded its ${timeout} millisecond timeout.`,
    );
  }
  if (options.signal === undefined) await page.waitForTimeout(wait.delay);
  else await waitForDuration(wait.delay, options.signal);
}

/*
Runs configured waits in order.
---
Inputs: Page and wait definitions.
---
Output: Completes when all waits finish.
*/
export async function executeWaitList(
  page: Page,
  waits: readonly WaitDefinition[],
  options: WaitExecutionOptions = {},
): Promise<void> {
  if (!Array.isArray(waits)) {
    throw new TypeError("Wait list must be an array.");
  }
  for (const wait of waits) {
    throwIfCancelled(options.signal);
    await executeWaitItem(page, wait, options);
  }
}
