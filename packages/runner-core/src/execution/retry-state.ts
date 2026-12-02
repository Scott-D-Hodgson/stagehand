export interface CaseRetryState {
  retriesRemaining: number;
  latestCheckpoint: number | undefined;
}

/*
Creates the retry state for one Case.
---
Inputs: The maximum number of additional attempts.
---
Output: An independent Case-wide retry state.
*/
export function createCaseRetryState(retryCount: number): CaseRetryState {
  if (!Number.isSafeInteger(retryCount) || retryCount < 0) {
    throw new RangeError("The Case retry count must be a non-negative safe integer.");
  }
  return { retriesRemaining: retryCount, latestCheckpoint: undefined };
}

/*
Records the position of the latest reached checkpoint.
---
Inputs: Case retry state and expanded checkpoint index.
---
Output: Updated retry state.
*/
export function recordRetryCheckpoint(state: CaseRetryState, index: number): CaseRetryState {
  if (!Number.isSafeInteger(index) || index < 0) {
    throw new RangeError("A checkpoint index must be a non-negative safe integer.");
  }
  return { ...state, latestCheckpoint: index };
}

/*
Consumes one retry and chooses where the next attempt begins.
---
Inputs: Case retry state and whether its session is available.
---
Output: A starting index and updated state, or nothing when the limit is exhausted.
*/
export function takeCaseRetry(state: CaseRetryState, sessionAvailable: boolean): { startIndex: number; state: CaseRetryState } | undefined {
  if (state.retriesRemaining === 0) {
    return undefined;
  }
  return {
    startIndex: sessionAvailable && state.latestCheckpoint !== undefined ? state.latestCheckpoint + 1 : 0,
    state: {
      retriesRemaining: state.retriesRemaining - 1,
      latestCheckpoint: sessionAvailable ? state.latestCheckpoint : undefined,
    },
  };
}
