import assert from "node:assert/strict";
import { test } from "node:test";
import { CasePreparationError, getLocalRunDate, prepareRunForExecution } from "@stagehand/runner-core";

test("prepares tokenized fields and shared locator waits before browser work", () => {
  const prepared = prepareRunForExecution({
    locale: "en-CA",
    planVariables: { office: { default: "North" }, password: { default: { env: "SYNTHETIC_PASSWORD" } } },
    environment: { SYNTHETIC_PASSWORD: "not-a-real-secret" },
    sharedSteps: { flow: [{ action: "fill", name: "Fill", description: "Fill", locator: { label: "Office {{office}}" }, value: "{{password}}", before: [{ waitFor: { css: '[data-office="{{office}}"]' } }] }] },
    cases: [{ case: { version: 1, id: "example", steps: [{ action: "sharedSteps", name: "Shared Steps", description: "Use flow", id: "flow" }] } }],
  });
  assert.equal(prepared.cases[0].steps[0].locator.label, "Office North");
  assert.equal(prepared.cases[0].steps[0].value, "not-a-real-secret");
  assert.deepEqual(prepared.cases[0].protectedValues, ["not-a-real-secret"]);
  assert.equal(prepared.cases[0].stepIdentities[0].sharedStepId, "flow");
});

test("rejects protected tokenized locators and missing tokens during preflight", () => {
  for (const [step, expectedPath, expectedReason] of [
    [{ action: "click", name: "Click", description: "Click", locator: { label: "{{secret}}" } }, "/steps/0/locator/label", "invalidPreparedCase"],
    [{ action: "type", name: "Type", description: "Type", locator: { role: "textbox" }, text: "{{missing}}" }, "/steps/0/text", "missingVariable"],
  ]) {
    assert.throws(() => prepareRunForExecution({ locale: "en-CA", planVariables: { secret: { default: { env: "SYNTHETIC" } } }, environment: { SYNTHETIC: "not-a-real-secret" }, cases: [{ case: { version: 1, id: "example", steps: [step] } }] }),
      (error) => error instanceof CasePreparationError && error.path === expectedPath && error.reason === expectedReason && !error.message.includes("not-a-real-secret"));
  }
});

test("uses one supplied run date across cases and shared steps", () => {
  const date = { type: "date", base: "today", offsetDays: 29, format: "MM/dd/yyyy", locales: { "fr-CA": "yyyy-MM-dd" } };
  const step = { action: "fill", name: "Fill", description: "Test step", locator: { css: "#date" }, value: "{{booking}}" };
  const prepared = prepareRunForExecution({
    locale: "fr-CA",
    today: "2026-12-05",
    planVariables: { booking: date },
    sharedSteps: { enterDate: [step] },
    cases: [
      { case: { version: 1, id: "first", settings: { retryCount: 1 }, steps: [step] } },
      { case: { version: 1, id: "second", steps: [{ action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "enterDate" }] } },
    ],
  });
  assert.deepEqual(prepared.cases.map((item) => item.steps[0].value), ["2027-01-03", "2027-01-03"]);
  assert.equal(prepared.cases[0].retryCount, 1);
});

test("captures local calendar fields without converting to UTC", () => {
  const local = new Date(2026, 11, 5, 23, 30);
  assert.equal(getLocalRunDate(local), "2026-12-05");
});

test("prepares retry policies and shared checkpoints without starting a browser", () => {
  const caseFile = { version: 1, id: "booking", steps: [] };
  assert.doesNotThrow(() => prepareRunForExecution({ locale: "en-CA", cases: [{ case: { ...caseFile, settings: { retryCount: 0 } } }] }));
  const prepared = prepareRunForExecution({ locale: "en-CA", sharedSteps: { flow: [{ action: "retryCheckpoint" , name: "Retry checkpoint", description: "Test step"}] }, cases: [{ case: { ...caseFile, settings: { retryCount: 1 }, steps: [{ action: "sharedSteps", name: "Shared Steps", description: "Test step", id: "flow" }] } }] });
  assert.equal(prepared.cases[0].retryCount, 1);
  assert.equal(prepared.cases[0].steps[0].action, "retryCheckpoint");
  assert.equal(prepared.cases[0].stepIdentities[0].sharedStepId, "flow");
});

test("prepares all supplied cases without creating a browser session", () => {
  const prepared = prepareRunForExecution({
    locale: "en-CA",
    planVariables: { email: { default: "tester@example.test" } },
    environment: { TEST_PASSWORD: "not-a-real-password" },
    cases: [
      {
        case: {
          version: 1,
          id: "sign-in",
          variables: { password: { default: { env: "TEST_PASSWORD" } } },
          steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#password" }, text: "{{password}}" }],
        },
      },
      {
        case: {
          version: 1,
          id: "enter-email",
          steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }],
        },
      },
    ],
  });
  assert.deepEqual(prepared.cases.map((entry) => ({
    caseId: entry.caseId,
    text: entry.steps[0].text,
    protectedValues: entry.protectedValues,
  })), [
    { caseId: "sign-in", text: "not-a-real-password", protectedValues: ["not-a-real-password"] },
    { caseId: "enter-email", text: "tester@example.test", protectedValues: [] },
  ]);
});

test("does not require an unused protected value from an unselected data set", () => {
  const prepared = prepareRunForExecution({
    locale: "en-CA",
    dataSets: [
      { name: "selected", variables: { email: { default: "tester@example.test" } } },
      { name: "unused", variables: { password: { default: { env: "TEST_PASSWORD" } } } },
    ],
    cases: [{
      selectedDataSet: "selected",
      case: {
        version: 1,
        id: "sign-in",
        steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#email" }, text: "{{email}}" }],
      },
    }],
  });
  assert.equal(prepared.cases[0].steps[0].text, "tester@example.test");
});

test("reports a missing effective protected value before returning prepared cases", () => {
  assert.throws(
    () => prepareRunForExecution({
      locale: "en-CA",
      cases: [{
        case: {
          version: 1,
          id: "sign-in",
          variables: { password: { default: { env: "TEST_PASSWORD" } } },
          steps: [{ action: "type", name: "Type", description: "Test step", locator: { css: "#password" }, text: "{{password}}" }],
        },
      }],
      environment: {},
    }),
    (error) => error instanceof CasePreparationError
      && error.caseId === "sign-in"
      && error.reason === "unresolvedProtectedValue"
      && error.environmentVariable === "TEST_PASSWORD",
  );
});
