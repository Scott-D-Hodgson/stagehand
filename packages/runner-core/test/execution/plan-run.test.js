import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { createResultDocument, executePlanRun } from "@stagehand/runner-core";
import { validateResult } from "@stagehand/result-model";
import { createServer } from "node:http";

afterEach(() => mock.restoreAll());

test("reports cancellation while a Wait is active", async () => {
  const controller = new AbortController();
  let navigated = false;
  const page = {
    isClosed() { return false; },
    locator() { return { count() { controller.abort(); return new Promise(() => {}); } }; },
    async goto() { navigated = true; return null; },
  };
  const browser = createBrowser({ page });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    signal: controller.signal,
    cases: [{ case: { version: 1, id: "case-a", steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test", before: [{ waitFor: { css: "#ready" } }] }] } }],
  });
  assert.equal(outcome.status, "cancelled");
  assert.equal(outcome.cases[0].outcome.status, "cancelled");
  assert.equal(outcome.cases[0].steps[0].outcome, "cancelled");
  assert.equal(navigated, false);
});

test("reports a missing Plan time zone as a configuration error", async () => {
  const browser = createBrowser({ page: { isClosed() { return false; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{ case: { version: 1, id: "case-a", steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test", before: [{ waitUntil: "09:00", timeZone: "plan" }] }] } }],
  });
  assert.equal(outcome.status, "error");
  assert.equal(outcome.cases[0].diagnostics[0].message, "A Plan time zone must be configured for this Wait.");
});

test("notifies each retry attempt through IFTTT without exposing its key", async (t) => {
  const requests = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    requests.push(JSON.parse(body));
    response.writeHead(200);
    response.end("ok");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  let calls = 0;
  const browser = createBrowser({ page: { isClosed() { return false; }, async goto() { if (calls++ === 0) throw new Error("failed"); return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const urls = [];
  const outcome = await executePlanRun({
    locale: "en-CA",
    environment: { IFTTT_KEY: "synthetic-secret" },
    notificationTransport: async (url, init) => {
      urls.push(String(url));
      assert.equal(init.redirect, "error");
      assert.ok(init.signal instanceof AbortSignal);
      return await fetch(`http://127.0.0.1:${server.address().port}/`, init);
    },
    cases: [{ case: { version: 1, id: "case-a", settings: { retryCount: 1, notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }],
  });
  assert.equal(outcome.status, "passed");
  assert.deepEqual(requests, [{ value1: "case-a", value2: "1", value3: "error" }, { value1: "case-a", value2: "2", value3: "passed" }]);
  assert.equal(urls[0], "https://maker.ifttt.com/trigger/stagehand/with/key/synthetic-secret");
  assert.doesNotMatch(JSON.stringify(outcome), /synthetic-secret/);
  const result = createResultDocument({ outcome, sourcePlan: { id: "test", version: 1, fingerprint: { algorithm: "sha256-v1", digest: "0".repeat(64) } }, startedAt: "2026-01-01T00:00:00.000Z", endedAt: "2026-01-01T00:00:01.000Z" });
  assert.equal(validateResult(result).valid, true);
  assert.doesNotMatch(JSON.stringify(result), /synthetic-secret/);
});

test("reports notification failure separately from a passing Case", async () => {
  const browser = createBrowser({ page: { isClosed() { return false; }, async goto() { return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", environment: { IFTTT_KEY: "synthetic-secret" }, notificationTransport: async () => { throw new Error("synthetic-secret"); }, cases: [{ case: { version: 1, id: "case-a", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(outcome.status, "passed");
  assert.equal(outcome.cases[0].outcome.status, "passed");
  assert.equal(outcome.cases[0].diagnostics[0].code, "notification.delivery");
  assert.doesNotMatch(JSON.stringify(outcome), /synthetic-secret/);
  const result = createResultDocument({ outcome, sourcePlan: { id: "test", version: 1, fingerprint: { algorithm: "sha256-v1", digest: "0".repeat(64) } }, startedAt: "2026-01-01T00:00:00.000Z", endedAt: "2026-01-01T00:00:01.000Z" });
  assert.equal(validateResult(result).valid, true);
});

test("reports missing keys and unsuccessful responses without changing test outcomes", async () => {
  mock.method(chromium, "launch", async () => createBrowser({ page: { isClosed() { return false; }, async goto() { return null; } } }).launch());
  const caseFile = { version: 1, id: "case-a", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] };
  let calls = 0;
  const transport = async () => { calls += 1; return new Response("synthetic-secret", { status: 503 }); };
  const missing = await executePlanRun({ locale: "en-CA", environment: {}, notificationTransport: transport, cases: [{ case: caseFile }] });
  assert.equal(missing.status, "passed");
  assert.equal(missing.cases[0].diagnostics[0].code, "notification.delivery");
  assert.equal(calls, 0);
  const failed = await executePlanRun({ locale: "en-CA", environment: { IFTTT_KEY: "synthetic-secret" }, notificationTransport: transport, cases: [{ case: caseFile }] });
  assert.equal(failed.status, "passed");
  assert.equal(failed.cases[0].diagnostics[0].code, "notification.delivery");
  assert.equal(calls, 1);
  assert.doesNotMatch(JSON.stringify(failed), /synthetic-secret/);
});

test("notification time does not turn a passing Case into a timeout", async () => {
  let now = 0;
  const browser = createBrowser({ page: { isClosed() { return false; }, async goto() { now = 599_999; return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    clock: { now: () => now },
    environment: { IFTTT_KEY: "synthetic-secret" },
    notificationTransport: async () => { now += 5_000; throw new Error("delivery failed"); },
    cases: [{ case: { version: 1, id: "case-a", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }],
  });
  assert.equal(outcome.status, "passed");
  assert.equal(outcome.cases[0].outcome.status, "passed");
  assert.equal(outcome.cases[0].diagnostics[0].code, "notification.delivery");
});

test("failed assertions remain failed when notification delivery fails", async () => {
  const locator = { async waitFor() {}, async count() { return 1; }, async innerText() { return "wrong"; } };
  const browser = createBrowser({ page: { isClosed() { return false; }, locator() { return locator; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", environment: { IFTTT_KEY: "synthetic-secret" }, notificationTransport: async () => new Response("", { status: 503 }), cases: [{ case: { version: 1, id: "case-a", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "expected" } }] } }] });
  assert.equal(outcome.status, "failed");
  assert.equal(outcome.cases[0].outcome.status, "failed");
  assert.ok(outcome.cases[0].diagnostics.some((diagnostic) => diagnostic.code === "notification.delivery"));
});

test("reports an error when the initial Case session cannot be created", async () => {
  const browser = createBrowser({ onNewPage() { throw new Error("session setup failed"); } });
  mock.method(chromium, "launch", async () => browser.launch());
  const payloads = [];
  const outcome = await executePlanRun({
    locale: "en-CA",
    environment: { IFTTT_KEY: "synthetic-secret" },
    notificationTransport: async (_url, init) => { payloads.push(JSON.parse(init.body)); return new Response("ok"); },
    cases: [{ case: { version: 1, id: "case-a", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [] } }],
  });
  assert.equal(outcome.status, "error");
  assert.deepEqual(payloads, [{ value1: "case-a", value2: "1", value3: "error" }]);
  assert.doesNotMatch(JSON.stringify(outcome), /synthetic-secret/);
});

test("reports a failed Case when accessibility findings trigger its failure policy", async () => {
  const browser = createBrowser({ page: { isClosed() { return false; }, async goto() { return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  mock.method(AxeBuilder.prototype, "analyze", async () => accessibilityResults());
  const payloads = [];
  const outcome = await executePlanRun({
    locale: "en-CA",
    runSettings: { accessibility: { enabled: true, failOnViolation: true } },
    environment: { IFTTT_KEY: "synthetic-secret" },
    notificationTransport: async (_url, init) => { payloads.push(JSON.parse(init.body)); return new Response("ok"); },
    cases: [{ case: { version: 1, id: "case-a", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }],
  });
  assert.equal(outcome.status, "failed");
  assert.deepEqual(payloads, [{ value1: "case-a", value2: "1", value3: "failed" }]);
});

test("retries from the latest shared checkpoint in the same session and records attempts", async () => {
  const events = [];
  let failures = 0;
  const browser = createBrowser({ page: {
    isClosed() { return false; },
    async goto(url) {
      events.push(url);
      if (url.endsWith("/work") && failures++ === 0) throw new Error("temporary failure");
      return null;
    },
  } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    sharedSteps: { flow: [{ action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"}, { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/work" }] },
    cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/login" }, { action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "flow" }] } }],
  });
  assert.equal(outcome.status, "passed");
  assert.equal(browser.contexts.length, 1);
  assert.deepEqual(events, ["https://example.test/login", "https://example.test/work", "https://example.test/work"]);
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => ({ start: attempt.startIndex, outcome: attempt.outcome, indexes: attempt.steps.map((step) => step.index) })), [
    { start: 0, outcome: "error", indexes: [0, 1, 2] },
    { start: 2, outcome: "passed", indexes: [2] },
  ]);
  const result = createResultDocument({ outcome, sourcePlan: { id: "test", version: 1, fingerprint: { algorithm: "sha256-v1", digest: "0".repeat(64) } }, startedAt: "2026-01-01T00:00:00.000Z", endedAt: "2026-01-01T00:00:01.000Z" });
  assert.equal(validateResult(result).valid, true);
  assert.equal(result.cases[0].attempts.length, 2);
});

test("retries before a checkpoint from the beginning and respects the Case limit", async () => {
  let calls = 0;
  const browser = createBrowser({ page: { isClosed() { return false; }, async goto() { calls += 1; throw new Error("failure"); } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 2 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }, { action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"}] } }] });
  assert.equal(calls, 3);
  assert.equal(outcome.status, "error");
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.startIndex), [0, 0, 0]);
});

test("stops if replacing a closed session fails", async () => {
  let calls = 0;
  const browser = createBrowser({ onNewPage(index) { if (index > 0) throw new Error("setup failed"); }, page: { isClosed() { return true; }, async goto() { calls += 1; throw new Error("session closed"); } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 2 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(calls, 1);
  assert.equal(outcome.status, "error");
  assert.equal(outcome.cases[0].attempts.length, 1);
  assert.equal(outcome.cases[0].diagnostics[0].code, "runner.infrastructure");
});

test("restarts from the Case beginning in a replacement session after page loss", async () => {
  const events = [];
  const closed = [];
  const firstPage = { isClosed() { return true; }, async goto(url) { events.push(url); if (url.endsWith("/work")) throw new Error("page closed"); return null; } };
  const secondPage = { isClosed() { return false; }, async goto(url) { events.push(url); return null; } };
  const browser = createBrowser({ pages: [firstPage, secondPage], onContextClose(index) { closed.push(index); } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [
    { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/login" },
    { action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"},
    { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/work" },
  ] } }] });
  assert.equal(outcome.status, "passed");
  assert.equal(browser.contexts.length, 2);
  assert.deepEqual(closed, [0, 1]);
  assert.deepEqual(events, ["https://example.test/login", "https://example.test/work", "https://example.test/login", "https://example.test/work"]);
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.startIndex), [0, 0]);
});

test("relaunches Chromium when the browser process disconnected", async () => {
  const first = createBrowser({ page: { isClosed() { return false; }, async goto() { throw new Error("disconnected"); } } });
  first.browser.isConnected = () => false;
  const second = createBrowser({ page: { isClosed() { return false; }, async goto() { return null; } } });
  let launches = 0;
  mock.method(chromium, "launch", async () => launches++ === 0 ? first.launch() : second.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(outcome.status, "passed");
  assert.equal(launches, 2);
  assert.equal(first.getCloseCount(), 1);
  assert.equal(second.getCloseCount(), 1);
});

test("replaces the session if the page closes during accessibility scanning", async () => {
  let closed = false;
  let scans = 0;
  const browser = createBrowser({ pages: [
    { isClosed() { return closed; }, async goto() { return null; } },
    { isClosed() { return false; }, async goto() { return null; } },
  ] });
  mock.method(chromium, "launch", async () => browser.launch());
  mock.method(AxeBuilder.prototype, "analyze", async () => {
    scans += 1;
    if (scans === 1) {
      closed = true;
      throw new Error("page closed");
    }
    return accessibilityResults();
  });
  const outcome = await executePlanRun({ locale: "en-CA", runSettings: { accessibility: { enabled: true } }, cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(outcome.status, "passed");
  assert.equal(browser.contexts.length, 2);
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.startIndex), [0, 0]);
});

test("counts repeated session losses against one Case-wide limit", async () => {
  const page = { isClosed() { return true; }, async goto() { throw new Error("page closed"); } };
  const browser = createBrowser({ page });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 2 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(outcome.status, "error");
  assert.equal(browser.contexts.length, 3);
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.startIndex), [0, 0, 0]);
});

test("reports a cleanup failure without creating a replacement session", async () => {
  const browser = createBrowser({ onContextClose() { throw new Error("cleanup failed"); }, page: { isClosed() { return true; }, async goto() { throw new Error("page closed"); } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(outcome.status, "error");
  assert.equal(browser.contexts.length, 1);
  assert.deepEqual(outcome.cases[0].diagnostics.map((entry) => entry.code), ["browser.action", "cleanup.failure"]);
  assert.equal(outcome.cases[0].attempts.length, 1);
});

test("does not create a replacement if cancellation arrives during session cleanup", async () => {
  const controller = new AbortController();
  const browser = createBrowser({ onContextClose() { controller.abort(); }, page: { isClosed() { return true; }, async goto() { throw new Error("page closed"); } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", signal: controller.signal, cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } }] });
  assert.equal(outcome.status, "cancelled");
  assert.equal(browser.contexts.length, 1);
  assert.equal(browser.getCloseCount(), 1);
  assert.equal(outcome.cases[0].attempts.length, 1);
});

test("advances to the latest checkpoint without resetting the Case-wide limit", async () => {
  const calls = [];
  let first = true;
  const browser = createBrowser({ page: {
    isClosed() { return false; },
    async goto(url) {
      calls.push(url);
      if (url.endsWith("/one") && first) { first = false; throw new Error("first"); }
      if (url.endsWith("/two")) throw new Error("second");
      return null;
    },
  } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 2 }, steps: [
    { action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"},
    { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/one" },
    { action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"},
    { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/two" },
  ] } }] });
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.startIndex), [0, 1, 3]);
  assert.deepEqual(calls, ["https://example.test/one", "https://example.test/one", "https://example.test/two", "https://example.test/two"]);
  assert.equal(outcome.status, "error");
});

test("retries a hard assertion failure and records the earlier failed attempt", async () => {
  let reads = 0;
  const locator = { async waitFor() {}, async count() { return 1; }, async innerText() { return reads++ === 0 ? "wrong" : "expected"; } };
  const browser = createBrowser({ page: { isClosed() { return false; }, locator() { return locator; }, async waitForTimeout() {} } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "expected" } }] } }] });
  assert.equal(outcome.status, "passed");
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.outcome), ["failed", "passed"]);
});

test("retains an unresolved soft failure before a checkpoint across retries", async () => {
  const locator = { async waitFor() {}, async count() { return 1; }, async innerText() { return "wrong"; } };
  const browser = createBrowser({ page: { isClosed() { return false; }, locator() { return locator; }, async waitForTimeout() {}, async goto() { return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [
    { action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "expected" }, soft: true },
    { action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"},
    { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" },
  ] } }] });
  assert.equal(outcome.status, "failed");
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.outcome), ["failed", "failed"]);
  assert.equal(outcome.cases[0].softFailures.length, 1);
});

test("retains a soft failure preceding a checkpoint when a later action throws", async () => {
  let calls = 0;
  const locator = { async waitFor() {}, async count() { return 1; }, async innerText() { return "wrong"; } };
  const browser = createBrowser({ page: { isClosed() { return false; }, locator() { return locator; }, async waitForTimeout() {}, async goto() { if (calls++ === 0) throw new Error("temporary"); return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({ locale: "en-CA", cases: [{ case: { version: 1, id: "retry", settings: { retryCount: 1 }, steps: [
    { action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "expected" }, soft: true },
    { action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"},
    { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" },
  ] } }] });
  assert.equal(outcome.status, "failed");
  assert.deepEqual(outcome.cases[0].attempts.map((attempt) => attempt.outcome), ["error", "failed"]);
  assert.equal(outcome.cases[0].softFailures.length, 1);
});

function createBrowser({ onContextClose = () => {}, onNewPage = () => {}, page = {}, pages } = {}) {
  const contexts = [];
  let launchCount = 0;
  let closeCount = 0;
  const browser = {
    async newContext() {
      const context = {
        async newPage() { onNewPage(contexts.length - 1); return pages?.[contexts.length - 1] ?? page; },
        async close() { onContextClose(contexts.length - 1); },
      };
      contexts.push(context);
      return context;
    },
    async close() { closeCount += 1; },
    isConnected() { return true; },
  };
  return {
    browser,
    contexts,
    getLaunchCount() { return launchCount; },
    getCloseCount() { return closeCount; },
    launch() { launchCount += 1; return browser; },
  };
}

function caseFile(id) {
  return { version: 1, id, steps: [] };
}

function accessibilityResults() {
  return {
    url: "https://example.test/form",
    violations: [{
      id: "synthetic",
      description: "Synthetic description",
      help: "Synthetic help",
      helpUrl: "https://example.test/help",
      impact: "serious",
      tags: ["wcag2a"],
      nodes: [{ html: "<input>", target: ["input"], any: [], all: [], none: [] }],
    }],
    incomplete: [],
    passes: [],
    inapplicable: [],
  };
}

test("prepares all cases before starting Chromium and runs them sequentially", async () => {
  const browser = createBrowser();
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{ case: caseFile("first") }, { case: caseFile("second") }],
  });
  assert.equal(browser.getLaunchCount(), 1);
  assert.equal(browser.contexts.length, 2);
  assert.equal(browser.getCloseCount(), 1);
  assert.deepEqual(outcome.counts, { passed: 2, failed: 0, cancelled: 0, error: 0 });
  assert.deepEqual(outcome.cases.map((entry) => entry.caseId), ["first", "second"]);
  assert.equal(outcome.status, "passed");
});

test("returns a preflight error without starting Chromium", async () => {
  const browser = createBrowser();
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{
      case: {
        version: 1,
        id: "invalid",
        steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{missing}}" }],
      },
    }],
  });
  assert.equal(browser.getLaunchCount(), 0);
  assert.equal(outcome.status, "error");
  assert.equal(outcome.preflightError?.reason, "missingVariable");
});

test("stops before the next case when cancellation is requested", async () => {
  const controller = new AbortController();
  const browser = createBrowser({ onContextClose(index) {
    if (index === 0) {
      controller.abort();
    }
  } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{ case: caseFile("first") }, { case: caseFile("second") }],
    signal: controller.signal,
  });
  assert.equal(browser.contexts.length, 1);
  assert.deepEqual(outcome.counts, { passed: 1, failed: 0, cancelled: 0, error: 0 });
  assert.equal(outcome.status, "cancelled");
});

test("records cancellation before any case starts", async () => {
  const controller = new AbortController();
  controller.abort();
  const browser = createBrowser();
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{ case: caseFile("not-started") }],
    signal: controller.signal,
  });
  assert.equal(browser.getLaunchCount(), 0);
  assert.deepEqual(outcome.counts, { passed: 0, failed: 0, cancelled: 0, error: 0 });
  assert.equal(outcome.status, "cancelled");
});

test("records a hard assertion failure and continues to an independent case", async () => {
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async innerText() { return "Actual"; },
  };
  const browser = createBrowser({
    page: {
      locator() { return locator; },
      async waitForTimeout() {},
      isClosed() { return false; },
    },
  });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [
      { case: { version: 1, id: "fails", steps: [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "Expected" } }] } },
      { case: caseFile("later") },
    ],
  });
  assert.deepEqual(outcome.cases.map((entry) => entry.outcome.status), ["failed", "passed"]);
  assert.equal(outcome.status, "failed");
});

test("retains earlier soft failures and the stopping hard failure as timed step results", async () => {
  const locator = { async waitFor() {}, async count() { return 1; }, async innerText() { return "Actual"; } };
  const browser = createBrowser({ page: { locator() { return locator; }, isClosed() { return false; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const assertion = { action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "{{expected}}" }, timeout: 1 };
  const outcome = await executePlanRun({ locale: "en-CA", planVariables: { expected: { default: { env: "TEST_SECRET" } } }, environment: { TEST_SECRET: "private-synthetic-value" }, cases: [{ case: { version: 1, id: "example", steps: [{ ...assertion, soft: true }, assertion, assertion] } }] });
  const result = createResultDocument({ outcome, sourcePlan: { id: "plan", version: 1, fingerprint: { algorithm: "sha256-v1", digest: "a".repeat(64) } }, startedAt: "2026-11-04T12:00:00Z", endedAt: "2026-11-04T12:00:01Z" });
  assert.deepEqual(validateResult(result), { valid: true });
  assert.deepEqual(result.cases[0].steps.map((step) => [step.index, step.outcome, step.assertions[0].mode]), [[0, "failed", "soft"], [1, "failed", "hard"]]);
  assert.ok(result.cases[0].steps.every((step) => Number.isInteger(step.durationMs) && step.durationMs >= 0));
  assert.doesNotMatch(JSON.stringify(result), /private-synthetic-value/);
});

test("classifies a protected-value assertion mismatch as a failure without exposing the value", async () => {
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async innerText() { return "Actual"; },
  };
  const browser = createBrowser({ page: { locator() { return locator; }, isClosed() { return false; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    planVariables: { expected: { default: { env: "SYNTHETIC_SECRET" } } },
    environment: { SYNTHETIC_SECRET: "private-synthetic-value" },
    cases: [{ case: { version: 1, id: "protected", steps: [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "{{expected}}" } }] } }],
  });
  assert.equal(outcome.status, "failed");
  assert.equal(outcome.cases[0].outcome.status, "failed");
  assert.equal(outcome.cases[0].diagnostics[0].code, "assertion.hard");
  assert.doesNotMatch(JSON.stringify(outcome), /private-synthetic-value/);
});

test("keeps unexpected assertion errors operational when protected values are present", async () => {
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async innerText() { throw new Error("Synthetic browser error"); },
  };
  const browser = createBrowser({ page: { locator() { return locator; }, isClosed() { return false; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    planVariables: { expected: { default: { env: "SYNTHETIC_SECRET" } } },
    environment: { SYNTHETIC_SECRET: "private-synthetic-value" },
    cases: [{ case: { version: 1, id: "protected", steps: [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "{{expected}}" } }] } }],
  });
  assert.equal(outcome.status, "error");
  assert.equal(outcome.cases[0].diagnostics[0].code, "browser.action");
  assert.equal(outcome.cases[0].steps[0].outcome, "error");
  assert.equal(outcome.cases[0].steps[0].index, 0);
  assert.doesNotMatch(JSON.stringify(outcome), /private-synthetic-value/);
});

test("retains a hard assertion as primary when case cleanup also fails", async () => {
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async innerText() { return "Actual"; },
  };
  const browser = createBrowser({
    onContextClose() { throw new Error("Synthetic cleanup failure"); },
    page: {
      locator() { return locator; },
      async waitForTimeout() {},
      isClosed() { return false; },
    },
  });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{ case: { version: 1, id: "cleanup-after-assertion", steps: [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "Expected" } }] } }],
  });
  assert.equal(outcome.cases[0].outcome.status, "error");
  assert.deepEqual(outcome.cases[0].diagnostics, [
    {
      source: "runner",
      severity: "error",
      code: "assertion.hard",
      message: "A hard assertion failed.",
      stepIndex: 0,
    },
    {
      source: "runner",
      severity: "error",
      code: "cleanup.failure",
      message: "Cleanup failed after a hard assertion failure.",
      stepIndex: 0,
    },
  ]);
  assert.equal(outcome.operationalDiagnostic?.code, "cleanup.failure");
  assert.equal(outcome.status, "error");
});

test("records a browser action failure and continues to an independent case", async () => {
  const browser = createBrowser({
    onContextClose(index) {
      if (index === 0) {
        throw new Error("Synthetic cleanup failure");
      }
    },
    page: {
      isClosed() { return false; },
      async goto() { throw new Error("Synthetic navigation failure"); },
    },
  });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [
      { case: { version: 1, id: "cleanup-after-operation", steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test" }] } },
      { case: caseFile("later") },
    ],
  });
  assert.deepEqual(outcome.cases[0].diagnostics.map((diagnostic) => diagnostic.code), [
    "browser.action",
    "cleanup.failure",
  ]);
  assert.deepEqual(outcome.cases.map((entry) => entry.outcome.status), ["error", "passed"]);
  assert.equal(outcome.operationalDiagnostic?.code, "cleanup.failure");
  assert.equal(outcome.status, "error");
});

test("excludes browser session setup from active-case duration", async () => {
  let now = 0;
  const clock = { now() { return now; } };
  const browser = createBrowser({ onNewPage() { now = 100; } });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    cases: [{ case: caseFile("first") }],
    clock,
  });
  assert.equal(outcome.cases[0].durationMs, 0);
  assert.equal(outcome.durationMs, 100);
});

test("marks an expired active case as an error after cleanup and continues later cases", async () => {
  let now = 0;
  const closedContexts = [];
  const clock = { now() { return now; } };
  const browser = createBrowser({
    onContextClose(index) { closedContexts.push(index); },
    page: {
      isClosed() { return false; },
      async goto() { now = 600000; return null; },
    },
  });
  mock.method(chromium, "launch", async () => browser.launch());
  const outcome = await executePlanRun({
    locale: "en-CA",
    clock,
    cases: [
      { case: { version: 1, id: "expired", steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/slow" }] } },
      { case: caseFile("later") },
    ],
  });
  assert.deepEqual(outcome.cases.map((entry) => entry.outcome.status), ["error", "passed"]);
  assert.equal(outcome.cases[0].durationMs, 600000);
  assert.deepEqual(outcome.cases[0].diagnostics, [{
    source: "runner",
    severity: "error",
    code: "runner.infrastructure",
    message: "Active case execution exceeded the 10-minute limit.",
  }]);
  assert.deepEqual(closedContexts, [0, 1]);
  assert.equal(outcome.status, "error");
});

test("configured accessibility findings fail a case without stopping later steps", async () => {
  const events = [];
  const browser = createBrowser({
    page: {
      isClosed() { return false; },
      async goto(url) { events.push(url); return null; },
    },
  });
  mock.method(chromium, "launch", async () => browser.launch());
  mock.method(AxeBuilder.prototype, "analyze", async () => accessibilityResults());
  const outcome = await executePlanRun({
    locale: "en-CA",
    runSettings: { accessibility: { enabled: true, failOnViolation: true } },
    cases: [{
      case: {
        version: 1,
        id: "accessibility",
        steps: [
          { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/first" },
          { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/second" },
        ],
      },
    }],
  });
  assert.deepEqual(events, ["https://example.test/first", "https://example.test/second"]);
  assert.equal(outcome.cases[0].outcome.status, "failed");
  assert.equal(outcome.status, "failed");
});

test("records an axe scan execution error with the accessibility diagnostic code", async () => {
  const browser = createBrowser({ page: { isClosed() { return false; }, async goto() { return null; } } });
  mock.method(chromium, "launch", async () => browser.launch());
  mock.method(AxeBuilder.prototype, "analyze", async () => { throw new Error("Synthetic analysis failure"); });
  const outcome = await executePlanRun({
    locale: "en-CA",
    runSettings: { accessibility: { enabled: true } },
    cases: [{ case: { version: 1, id: "accessibility", steps: [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/form" }] } }],
  });
  assert.equal(outcome.cases[0].outcome.status, "error");
  assert.deepEqual(outcome.cases[0].diagnostics, [{
    source: "accessibility",
    severity: "error",
    code: "accessibility.scan",
    message: "Accessibility scanning failed.",
    stepIndex: 0,
  }]);
  assert.equal(outcome.status, "error");
});
