import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { chromium } from "playwright";
import { CasePreparationError, StepExecutionError, startBrowserRun } from "@stagehand/runner-core";

afterEach(() => mock.restoreAll());

test("cancels an active Wait before its Step action and records the cancelled Step", async () => {
  const events = [];
  const { run, session } = await createSession({ async goto() { events.push("navigate"); } });
  const controller = new AbortController();
  const steps = [];
  try {
    const execution = session.executeSteps("example", [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test", before: [{ delay: 30_000 }] }], undefined, [], (step) => steps.push(step), 0, controller.signal);
    controller.abort();
    await assert.rejects(execution, { name: "CancellationError" });
    assert.deepEqual(events, []);
    assert.equal(steps[0]?.outcome, "cancelled");
  } finally {
    await run.close();
  }
});

test("direct Case execution rejects notification settings instead of silently ignoring them", async () => {
  const { run, session } = await createSession({});
  try {
    await assert.rejects(() => session.executeCase({ case: { version: 1, id: "example", settings: { notifications: { ifttt: { event: "stagehand", keyEnv: "IFTTT_KEY" } } }, steps: [] } }), (error) => error instanceof CasePreparationError && error.reason === "unsupportedNotificationPolicy");
  } finally {
    await run.close();
  }
});

async function createSession(page, settings = {}) {
  const browser = {
    async newContext() {
      return {
        async newPage() {
          return page;
        },
        async close() {},
      };
    },
    async close() {},
  };
  mock.method(chromium, "launch", async () => browser);
  const run = await startBrowserRun(settings);
  return { run, session: await run.createCaseSession() };
}

test("prepares ordinary case variables before dispatching case steps", async () => {
  const events = [];
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially(text) { events.push(`type:${text}`); },
  };
  const { run, session } = await createSession({
    locator() { return locator; },
    async goto(url) { events.push(`navigate:${url}`); return null; },
  }, { locale: "fr-CA" });
  try {
    await session.executeCase({
      case: {
        version: 1,
        id: "sign-in",
        variables: {
          address: { default: "default.example.test", locales: { "fr-CA": "bonjour.example.test" } },
          attempts: { default: 3 },
        },
        steps: [
          { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "{{address}}" },
          { action: "type", name: "Type", description: "Test step", locator: { css: "#attempts" }, text: "{{attempts}}" },
        ],
      },
    });
    assert.deepEqual(events, ["navigate:https://bonjour.example.test", "type:3"]);
  } finally {
    await run.close();
  }
});

test("uses injected protected values for case execution and redacts soft failure evidence", async () => {
  const typed = [];
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially(value) { typed.push(value); },
    async innerText() { return "Actual not-a-real-password"; },
  };
  const { run, session } = await createSession({ locator() { return locator; } });
  try {
    const failures = await session.executeCase({
      case: {
        version: 1,
        id: "protected-case",
        variables: { password: { default: { env: "TEST_PASSWORD" } } },
        steps: [
          { action: "type", name: "Type", description: "Test step", locator: { css: "#password" }, text: "{{password}}" },
          { action: "assertText", name: "Assert text", description: "Test step", locator: { css: "#message" }, expected: { default: "{{password}}" }, soft: true },
        ],
      },
      environment: { TEST_PASSWORD: "not-a-real-password" },
    });
    assert.deepEqual(typed, ["not-a-real-password"]);
    assert.equal(failures.length, 1);
    assert.equal(failures[0].expected, "[REDACTED]");
    assert.equal(failures[0].actual, "Actual [REDACTED]");
    assert.match(failures[0].message, /\[REDACTED\]/);
  } finally {
    await run.close();
  }
});

test("uses plan variables when the case does not define the referenced name", async () => {
  let typedText;
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially(text) { typedText = text; },
  };
  const { run, session } = await createSession({ locator() { return locator; } });
  try {
    await session.executeCase({
      case: {
        version: 1,
        id: "sign-in",
        steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }],
      },
      planVariables: { email: { default: "tester@example.test" } },
    });
    assert.equal(typedText, "tester@example.test");
  } finally {
    await run.close();
  }
});

test("prepares case steps with the selected data-set values", async () => {
  let typedText;
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially(text) { typedText = text; },
  };
  const { run, session } = await createSession({ locator() { return locator; } }, { locale: "fr-CA" });
  try {
    await session.executeCase({
      case: {
        version: 1,
        id: "sign-in",
        dataSets: { default: {} },
        variables: { email: { default: "case@example.test" } },
        steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }],
      },
      dataSets: [
        { name: "canada", variables: { email: { default: "canada@example.test", locales: { "fr-CA": "canada-fr@example.test" } } } },
      ],
      selectedDataSet: "canada",
    });
    assert.equal(typedText, "canada-fr@example.test");
  } finally {
    await run.close();
  }
});

test("expands and dispatches shared steps using the calling case data set", async () => {
  const events = [];
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially(text) { events.push(`type:${text}`); },
  };
  const { run, session } = await createSession({
    locator() { return locator; },
    async goto(url) { events.push(`navigate:${url}`); return null; },
  }, { locale: "fr-CA" });
  try {
    await session.executeCase({
      case: {
        version: 1,
        id: "checkout",
        dataSets: { default: {} },
        steps: [
          { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/start" },
          { action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "sign-in" },
          { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/complete" },
        ],
      },
      dataSets: [{ name: "canada", variables: { email: { default: "canada@example.test", locales: { "fr-CA": "canada-fr@example.test" } } } }],
      selectedDataSet: "canada",
      sharedSteps: { "sign-in": [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }] },
    });
    assert.deepEqual(events, [
      "navigate:https://example.test/start",
      "type:canada-fr@example.test",
      "navigate:https://example.test/complete",
    ]);
  } finally {
    await run.close();
  }
});

test("retains shared-step identity when an expanded step fails", async () => {
  const { run, session } = await createSession({
    async goto() { throw new Error("navigation failed"); },
  });
  try {
    await assert.rejects(
      session.executeCase({
        case: {
          version: 1,
          id: "checkout",
          steps: [{ action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "sign-in" }],
        },
        sharedSteps: { "sign-in": [{ action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/sign-in" }] },
      }),
      (error) => error instanceof StepExecutionError
        && error.caseId === "checkout"
        && error.stepIndex === 0
        && error.caseStepIndex === 0
        && error.sharedStepId === "sign-in"
        && error.sharedStepIndex === 0,
    );
  } finally {
    await run.close();
  }
});

test("retains shared-step identity on a soft assertion failure", async () => {
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async innerText() { return "Actual"; },
  };
  const { run, session } = await createSession({ locator() { return locator; } });
  try {
    const failures = await session.executeCase({
      case: {
        version: 1,
        id: "checkout",
        steps: [{ action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "sign-in" }],
      },
      sharedSteps: { "sign-in": [{ action: "assertText", name: "Assert text", description: "Test step", locator: { css: "h1" }, expected: { default: "Expected" }, soft: true }] },
    });
    assert.deepEqual(failures.map(({ caseId, stepIndex, caseStepIndex, sharedStepId, sharedStepIndex }) => ({
      caseId, stepIndex, caseStepIndex, sharedStepId, sharedStepIndex,
    })), [{
      caseId: "checkout", stepIndex: 0, caseStepIndex: 0, sharedStepId: "sign-in", sharedStepIndex: 0,
    }]);
  } finally {
    await run.close();
  }
});

test("retains shared-step identity when preparation fails", async () => {
  const { run, session } = await createSession({});
  try {
    await assert.rejects(
      session.executeCase({
        case: {
          version: 1,
          id: "checkout",
          steps: [{ action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "sign-in" }],
        },
        sharedSteps: { "sign-in": [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{missing}}" }] },
      }),
      (error) => error instanceof CasePreparationError
        && error.path === "/sharedSteps/sign-in/0/text"
        && error.caseStepIndex === 0
        && error.sharedStepId === "sign-in"
        && error.sharedStepIndex === 0,
    );
  } finally {
    await run.close();
  }
});

test("keeps selected data sets isolated between executeCase calls", async () => {
  const typed = [];
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially(text) { typed.push(text); },
  };
  const { run, session } = await createSession({ locator() { return locator; } });
  const caseFile = {
    version: 1,
    id: "sign-in",
    steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }],
  };
  const dataSets = [
    { name: "first", variables: { email: { default: "first@example.test" } } },
    { name: "second", variables: { email: { default: "second@example.test" } } },
  ];
  try {
    await session.executeCase({ case: caseFile, dataSets, selectedDataSet: "first" });
    await session.executeCase({ case: caseFile, dataSets, selectedDataSet: "second" });
    assert.deepEqual(typed, ["first@example.test", "second@example.test"]);
  } finally {
    await run.close();
  }
});

test("stops before dispatch when the selected data set is unknown", async () => {
  let typed = false;
  const locator = {
    async waitFor() {},
    async count() { return 1; },
    async pressSequentially() { typed = true; },
  };
  const { run, session } = await createSession({ locator() { return locator; } });
  try {
    await assert.rejects(
      session.executeCase({
        case: {
          version: 1,
          id: "sign-in",
          steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }],
        },
        dataSets: [],
        selectedDataSet: "missing",
      }),
      (error) => error instanceof CasePreparationError
        && error.caseId === "sign-in"
        && error.path === "/dataSetSelection"
        && error.reason === "unknownDataSet"
        && error.message.includes('No data set named "missing"'),
    );
    assert.equal(typed, false);
  } finally {
    await run.close();
  }
});

test("stops before dispatch when ordinary case preparation fails", async () => {
  let navigated = false;
  const { run, session } = await createSession({
    async goto() { navigated = true; return null; },
  });
  try {
    await assert.rejects(
      session.executeCase({
        case: {
          version: 1,
          id: "sign-in",
          steps: [
            { action: "navigate", name: "Navigate", description: "Test step", protocol: "https://", url: "example.test/start" },
            { action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{missing}}" },
          ],
        },
      }),
      (error) => error instanceof CasePreparationError
        && error.caseId === "sign-in"
        && error.path === "/steps/1/text"
        && error.reason === "missingVariable"
        && error.message.includes('No variable named "missing"'),
    );
    assert.equal(navigated, false);
  } finally {
    await run.close();
  }
});
