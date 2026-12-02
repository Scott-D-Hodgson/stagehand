import assert from "node:assert/strict";
import { test } from "node:test";
import { createCaseRetryState, recordRetryCheckpoint, takeCaseRetry } from "../../dist/execution/retry-state.js";

test("uses one Case-wide retry limit across successive checkpoints", () => {
  let state = createCaseRetryState(2);
  const first = takeCaseRetry(state, true);
  assert.equal(first.startIndex, 0);
  state = recordRetryCheckpoint(first.state, 4);
  state = recordRetryCheckpoint(state, 7);
  const second = takeCaseRetry(state, true);
  assert.equal(second.startIndex, 8);
  assert.equal(takeCaseRetry(second.state, true), undefined);
});

test("restarts and clears the checkpoint when the session is lost", () => {
  const state = recordRetryCheckpoint(createCaseRetryState(2), 3);
  const retry = takeCaseRetry(state, false);
  assert.deepEqual(retry, { startIndex: 0, state: { retriesRemaining: 1, latestCheckpoint: undefined } });
  assert.equal(takeCaseRetry(retry.state, true).startIndex, 0);
});

test("rejects invalid counts and checkpoint positions", () => {
  for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => createCaseRetryState(value), RangeError);
    assert.throws(() => recordRetryCheckpoint(createCaseRetryState(1), value), RangeError);
  }
});
