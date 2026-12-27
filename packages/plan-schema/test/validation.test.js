import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  caseSchemaV1,
  expandCaseSharedSteps,
  matchCaseReferences,
  planSchemaV1,
  prepareCase,
  prepareCaseSharedSteps,
  prepareCaseStep,
  resolveEnvironmentValue,
  resolveVariable,
  selectCaseDataSet,
  validateCase,
  validatePlan,
  validatePlanBundle,
} from "@stagehand/plan-schema";

test("requires a non-blank description for each shared-step group", () => {
  const plan = { version: 1, id: "example", cases: [], sharedSteps: { login: [] } };
  const missing = validatePlan(plan);
  assert.equal(missing.valid, false);
  assert.ok(missing.issues.some((issue) => issue.path === "/sharedStepsDescriptions/login" && issue.keyword === "sharedStepDescriptionRequired"));
  assert.equal(validatePlan({ ...plan, sharedStepsDescriptions: { login: "Sign in" } }).valid, true);
  assert.equal(validatePlan({ ...plan, sharedSteps: { login: [], logout: [] }, sharedStepsDescriptions: { login: "Sign in" } }).valid, false);
  for (const description of ["", "   ", 42]) {
    assert.equal(validatePlan({ ...plan, sharedStepsDescriptions: { login: description } }).valid, false);
  }
});

test("validates optional variable descriptions in Plans and Cases", () => {
  const definitions = [
    { default: "hello" },
    { default: 3 },
    { default: true },
    { default: { env: "EXAMPLE_NAME" } },
    { type: "date", base: "today", format: "MM/dd/yyyy" },
  ];
  for (const definition of definitions) {
    const plan = { ...planWithReferences("cases/example.json"), variables: { value: definition } };
    const caseFile = { version: 1, id: "example", steps: [], variables: { value: definition } };
    assert.equal(validatePlan(plan).valid, true);
    assert.equal(validateCase(caseFile).valid, true);
    assert.equal(validatePlan({ ...plan, variables: { value: { ...definition, description: "A useful value" } } }).valid, true);
    assert.equal(validateCase({ ...caseFile, variables: { value: { ...definition, description: "A useful value" } } }).valid, true);
    for (const description of ["", "   ", null]) {
      assert.equal(validatePlan({ ...plan, variables: { value: { ...definition, description } } }).valid, false);
      assert.equal(validateCase({ ...caseFile, variables: { value: { ...definition, description } } }).valid, false);
    }
  }
});

test("requires a non-blank name and description on every Step type", () => {
  const steps = [
    { action: "navigate", name: "Navigate", protocol: "https://", url: "example.test" },
    { action: "click", name: "Click", locator: { css: "#button" } },
    { action: "type", name: "Type", locator: { css: "#input" }, text: "text" },
    { action: "fill", name: "Fill", locator: { css: "#input" }, value: "value" },
    { action: "selectOption", name: "Select option", locator: { css: "#select" }, value: "value" },
    { action: "assertText", name: "Assert text", locator: { css: "#target" }, expected: { default: "text" } },
    { action: "assertHtml", name: "Assert HTML", locator: { css: "#target" }, expected: { default: "html" } },
    { action: "assertValue", name: "Assert value", locator: { css: "#target" }, expected: { default: "value" } },
    { action: "retryCheckpoint", name: "Retry checkpoint" },
    { action: "sharedSteps", name: "Shared Steps", id: "shared" },
  ];
  for (const step of steps) {
    const makeCase = (description) => ({ version: 1, id: "case-id", steps: [{ ...step, ...(description === undefined ? {} : { description }) }] });
    assert.equal(validateCase(makeCase("Describe the Step")).valid, true, step.action);
    for (const description of [undefined, "", "   ", null]) {
      assert.equal(validateCase(makeCase(description)).valid, false, `${step.action}: ${description}`);
    }
    for (const name of [undefined, "", "   ", null]) {
      const { name: _, ...withoutName } = step;
      const candidate = { ...withoutName, description: "Describe the Step", ...(name === undefined ? {} : { name }) };
      assert.equal(validateCase({ version: 1, id: "case-id", steps: [candidate] }).valid, false, `${step.action} name: ${name}`);
    }
  }
});

test("validates clock-time Wait fields and defaults without changing the document", () => {
  const makeCase = (wait) => ({ version: 1, id: "case-id", steps: [{ action: "navigate", name: "Navigate", description: "Open the page", protocol: "https://", url: "example.com", before: [wait] }] });
  const wait = { waitUntil: "09:30" };
  assert.equal(validateCase(makeCase(wait)).valid, true);
  assert.deepEqual(wait, { waitUntil: "09:30" });
  assert.equal(validateCase(makeCase({ waitUntil: "09:30:45", timeZone: "plan", past: "nextDay" })).valid, true);
  for (const invalid of [{ waitUntil: "25:00" }, { waitUntil: "9:30" }, { waitUntil: "09:30", timeZone: "UTC" }, { waitUntil: "09:30", past: "tomorrow" }]) {
    assert.equal(validateCase(makeCase(invalid)).valid, false);
  }
});

test("validates optional descriptions for every Wait type", () => {
  const waits = [{ delay: 1 }, { waitFor: { css: "#ready" } }, { waitForState: "networkidle" }];
  for (const wait of waits) {
    const makeCase = (value) => ({ version: 1, id: "case-id", steps: [{ action: "navigate", name: "Navigate", description: "Open the page", protocol: "https://", url: "example.com", before: [value] }] });
    assert.equal(validateCase(makeCase(wait)).valid, true);
    assert.equal(validateCase(makeCase({ ...wait, description: "Wait context" })).valid, true);
    for (const description of ["", 42, null]) {
      assert.equal(validateCase(makeCase({ ...wait, description })).valid, false);
    }
  }
});

test("accepts optional human-readable Plan and Case names", () => {
  const plan = { version: 1, id: "plan-id", cases: [] };
  const caseFile = { version: 1, id: "case-id", steps: [] };
  assert.equal(validatePlan(plan).valid, true);
  assert.equal(validateCase(caseFile).valid, true);
  assert.equal(validatePlan({ ...plan, name: "Plan name" }).valid, true);
  assert.equal(validateCase({ ...caseFile, name: "Case name" }).valid, true);
  for (const name of ["", 42, null]) {
    assert.equal(validatePlan({ ...plan, name }).valid, false);
    assert.equal(validateCase({ ...caseFile, name }).valid, false);
  }
});

test("accepts optional plain-text Plan and Case descriptions", () => {
  const plan = { version: 1, id: "plan-id", cases: [] };
  const caseFile = { version: 1, id: "case-id", steps: [] };
  assert.equal(validatePlan(plan).valid, true);
  assert.equal(validateCase(caseFile).valid, true);
  assert.equal(validatePlan({ ...plan, description: "First line\nSecond line" }).valid, true);
  assert.equal(validateCase({ ...caseFile, description: "Case description" }).valid, true);
  for (const description of ["", 42, null]) {
    assert.equal(validatePlan({ ...plan, description }).valid, false);
    assert.equal(validateCase({ ...caseFile, description }).valid, false);
  }
});

test("validates descriptions on all Case and shared Step types", () => {
  const steps = [
    { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.com" },
    { action: "click", name: "Click", description: 'Test Step', locator: { role: "button" } },
    { action: "type", name: "Type", description: 'Test Step', locator: { role: "textbox" }, text: "value" },
    { action: "fill", name: "Fill", description: 'Test Step', locator: { role: "textbox" }, value: "value" },
    { action: "selectOption", name: "Select option", description: 'Test Step', locator: { role: "combobox" }, value: "value" },
    { action: "assertText", name: "Assert text", description: 'Test Step', locator: { role: "heading" }, expected: { default: "value" } },
    { action: "assertHtml", name: "Assert HTML", description: 'Test Step', locator: { role: "heading" }, expected: { default: "value" } },
    { action: "assertValue", name: "Assert value", description: 'Test Step', locator: { role: "textbox" }, expected: { default: "value" } },
    { action: "retryCheckpoint", name: "Retry checkpoint", description: 'Test Step' },
    { action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "group" },
  ];
  for (const step of steps) {
    assert.equal(validateCase({ version: 1, id: "case", steps: [{ ...step, description: "Line one\nLine two" }] }).valid, true, step.action);
    for (const description of ["", 42, null]) {
      assert.equal(validateCase({ version: 1, id: "case", steps: [{ ...step, description }] }).valid, false, step.action);
    }
  }
  const plan = { ...planWithReferences("cases/example.json"), sharedStepsDescriptions: { group: "Shared checkpoint group" }, sharedSteps: { group: [{ action: "retryCheckpoint", name: "Retry checkpoint", description: "Shared checkpoint" }] } };
  assert.equal(validatePlanBundle(plan, [{ version: 1, id: "case", steps: [{ action: "sharedSteps", name: "Shared Steps", id: "group", description: "Call the group" }] }]).valid, true);
});

test("validates Case IFTTT notification configuration without accepting a key", () => {
  const base = { version: 1, id: "sample", steps: [] };
  assert.equal(validateCase({ ...base, settings: { notifications: { ifttt: { event: "test_event", keyEnv: "IFTTT_KEY" } } } }).valid, true);
  for (const ifttt of [{ event: "", keyEnv: "IFTTT_KEY" }, { event: "test/event", keyEnv: "IFTTT_KEY" }, { event: "test", keyEnv: "BAD-NAME" }, { event: "test", keyEnv: "IFTTT_KEY", key: "secret" }, { event: "test" }]) {
    assert.equal(validateCase({ ...base, settings: { notifications: { ifttt } } }).valid, false);
  }
});

function readFixture(path) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
}

function planWithReferences(...paths) {
  return {
    version: 1,
    id: "reference-test-plan",
    cases: paths.map((path) => ({ path })),
  };
}

test("validates Case retry counts and checkpoint steps without changing the source", () => {
  const caseFile = { version: 1, id: "booking", settings: { retryCount: 2 }, steps: [{ action: "retryCheckpoint", name: "Retry checkpoint", description: "First checkpoint" }, { action: "retryCheckpoint", name: "Retry checkpoint", description: "Second checkpoint" }] };
  const original = structuredClone(caseFile);
  assert.deepEqual(validateCase(caseFile), { valid: true });
  assert.deepEqual(caseFile, original);
  assert.equal(validateCase({ ...caseFile, settings: { retryCount: 0 } }).valid, true);
  assert.equal(validateCase({ ...caseFile, settings: {} }).valid, true);
  for (const retryCount of [-1, 1.5, "2", null, 9007199254740992]) {
    assert.equal(validateCase({ ...caseFile, settings: { retryCount } }).valid, false);
  }
  assert.equal(validateCase({ ...caseFile, steps: [{ action: "retryCheckpoint", name: "Retry checkpoint", description: 'Test Step', timeout: 1 }] }).valid, false);
});

test("preserves retry checkpoints and their identity inside shared groups", () => {
  const caseFile = { version: 1, id: "booking", settings: { retryCount: 2 }, steps: [{ action: "retryCheckpoint", name: "Retry checkpoint", description: "Case checkpoint" }, { action: "sharedSteps", name: "Shared Steps", id: "booking-flow", description: "Run shared steps" }] };
  const sharedSteps = { "booking-flow": [{ action: "retryCheckpoint", name: "Retry checkpoint", description: "First shared checkpoint" }, { action: "retryCheckpoint", name: "Retry checkpoint", description: "Second shared checkpoint" }] };
  const plan = { ...planWithReferences("cases/booking.json"), sharedSteps, sharedStepsDescriptions: { "booking-flow": "Booking flow" } };
  assert.deepEqual(validatePlanBundle(plan, [caseFile]), { valid: true });
  const result = prepareCaseSharedSteps({ case: caseFile, sharedSteps, locale: "en-CA" });
  assert.equal(result.prepared, true);
  if (!result.prepared) {
    return;
  }
  assert.deepEqual(result.steps.map(({ step, caseStepIndex, sharedStepId, sharedStepIndex }) => ({ action: step.action, name: step.name, description: step.description, caseStepIndex, sharedStepId, sharedStepIndex })), [
    { action: "retryCheckpoint", name: "Retry checkpoint", description: "Case checkpoint", caseStepIndex: 0, sharedStepId: undefined, sharedStepIndex: undefined },
    { action: "retryCheckpoint", name: "Retry checkpoint", description: "First shared checkpoint", caseStepIndex: 1, sharedStepId: "booking-flow", sharedStepIndex: 0 },
    { action: "retryCheckpoint", name: "Retry checkpoint", description: "Second shared checkpoint", caseStepIndex: 1, sharedStepId: "booking-flow", sharedStepIndex: 1 },
  ]);
});

test("accepts the example plan through the public package entry point", () => {
  const plan = readFixture("../examples/checkout-plan.json");
  assert.deepEqual(validatePlan(plan), { valid: true });
});

test("accepts the example case through the public package entry point", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  assert.deepEqual(validateCase(exampleCase), { valid: true });
});

test("accepts the full action and assertion example through the public entry point", () => {
  const actionCase = readFixture("../examples/cases/action-contract.json");
  assert.deepEqual(validateCase(actionCase), { valid: true });
});

test("publishes browser defaults without inserting them into validated input", () => {
  const plan = { version: 1, id: "defaults-test", cases: [] };
  const originalPlan = structuredClone(plan);
  assert.equal(planSchemaV1.$defs.planDefaults.properties.locale.default, "en-CA");
  assert.equal(planSchemaV1.$defs.planDefaults.properties.timeout.$ref, "#/$defs/timeout");
  assert.equal(planSchemaV1.$defs.timeout.default, 30000);
  assert.equal(planSchemaV1.$defs.browserSettings.properties.type.default, "chromium");
  assert.equal(planSchemaV1.$defs.browserSettings.properties.headless.default, true);
  assert.equal(planSchemaV1.$defs.browserSettings.properties.timeZone.default, "UTC");
  assert.equal(planSchemaV1.$defs.browserSettings.properties.viewport.properties.width.default, 1280);
  assert.equal(planSchemaV1.$defs.browserSettings.properties.viewport.properties.height.default, 720);
  assert.equal(planSchemaV1.$defs.accessibilitySettings.properties.enabled.default, false);
  assert.equal(planSchemaV1.$defs.accessibilitySettings.properties.failOnViolation.default, false);
  assert.deepEqual(validatePlan(plan), { valid: true });
  assert.deepEqual(plan, originalPlan);
  assert.equal("headless" in caseSchemaV1.$defs.browserSettings.properties, false);
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  assert.equal(
    validateCase({ ...exampleCase, settings: { browser: { headless: false } } }).valid,
    false,
  );
  assert.equal(caseSchemaV1.$defs.accessibilitySettings.properties.enabled.default, false);
  assert.equal(caseSchemaV1.$defs.accessibilitySettings.properties.failOnViolation.default, false);
});

test("accepts positive plan and case step-timeout settings", () => {
  const plan = { version: 1, id: "timeout-test", defaults: { timeout: 5000 }, cases: [] };
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  assert.deepEqual(validatePlan(plan), { valid: true });
  assert.deepEqual(validateCase({ ...exampleCase, settings: { timeout: 1000 } }), { valid: true });
  assert.equal(validatePlan({ ...plan, defaults: { timeout: 0 } }).valid, false);
  assert.equal(validateCase({ ...exampleCase, settings: { timeout: 1.5 } }).valid, false);
});

test("rejects malformed BCP 47 plan locales and case-level locale overrides", () => {
  const plan = readFixture("../examples/checkout-plan.json");
  plan.defaults.locale = "en__CA";
  const result = validatePlan(plan);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/defaults/locale" && issue.keyword === "invalidLocale",
    ),
  );
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  exampleCase.settings = { locale: "fr-CA" };
  const caseResult = validateCase(exampleCase);
  assert.equal(caseResult.valid, false);
  assert.ok(
    caseResult.issues.some(
      (issue) =>
        issue.path === "/settings" && issue.keyword === "additionalProperties",
    ),
  );
});

test("rejects invalid IANA time zones in plan defaults and case overrides", () => {
  const plan = readFixture("../examples/checkout-plan.json");
  plan.defaults.browser.timeZone = "Mars/Olympus";
  const planResult = validatePlan(plan);
  assert.equal(planResult.valid, false);
  assert.ok(
    planResult.issues.some(
      (issue) =>
        issue.path === "/defaults/browser/timeZone" &&
        issue.keyword === "invalidTimeZone",
    ),
  );
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  exampleCase.settings = { browser: { timeZone: "Mars/Olympus" } };
  const caseResult = validateCase(exampleCase);
  assert.equal(caseResult.valid, false);
  assert.ok(
    caseResult.issues.some(
      (issue) =>
        issue.path === "/settings/browser/timeZone" &&
        issue.keyword === "invalidTimeZone",
    ),
  );
});

test("accepts each supported locator strategy in click steps", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const locators = [
    { role: "button", name: "Sign in" },
    { label: "Email" },
    { css: "#submit" },
    { xpath: "//button" },
  ];
  for (const locator of locators) {
    assert.deepEqual(validateCase({ ...exampleCase, steps: [{ action: "click", name: "Click", description: 'Test Step', locator }] }), {
      valid: true,
    });
  }
});

test("uses the same locator shapes for step targets and waits", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const locators = [{ role: "button", name: "Continue" }, { label: "Date" }, { css: "#date" }, { xpath: "//input" }];
  for (const locator of locators) {
    const step = { action: "click", name: "Click", description: 'Test Step', locator, before: [{ waitFor: locator }] };
    assert.deepEqual(validateCase({ ...exampleCase, steps: [step] }), { valid: true });
  }
  for (const locator of [{ role: "button", css: "#date" }, { label: "" }, { xpath: 5 }]) {
    assert.equal(validateCase({ ...exampleCase, steps: [{ action: "click", name: "Click", description: 'Test Step', locator }] }).valid, false);
    assert.equal(validateCase({ ...exampleCase, steps: [{ action: "click", name: "Click", description: 'Test Step', locator: { role: "button" }, before: [{ waitFor: locator }] }] }).valid, false);
  }
});

test("accepts inner-text conditions only on CSS and XPath locators", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  for (const locator of [{ css: ".item", innerText: "Hello world" }, { xpath: "//button", innerText: "Continue" }]) {
    assert.equal(validateCase({ ...exampleCase, steps: [{ action: "click", name: "Click", description: 'Test Step', locator, before: [{ waitFor: locator }] }] }).valid, true);
  }
  for (const locator of [{ role: "button", innerText: "Hello" }, { label: "Name", innerText: "Hello" }, { css: ".item", innerText: "   " }, { xpath: "//button", innerText: 42 }, { css: ".item", innerHTML: "<b>Hello</b>" }]) {
    assert.equal(validateCase({ ...exampleCase, steps: [{ action: "click", name: "Click", description: 'Test Step', locator }] }).valid, false);
    assert.equal(validateCase({ ...exampleCase, steps: [{ action: "click", name: "Click", description: 'Test Step', locator: { role: "button" }, before: [{ waitFor: locator }] }] }).valid, false);
  }
});

test("rejects an action fixture with an unknown step property", () => {
  const invalidCase = readFixture("./fixtures/invalid-action-case.json");
  const result = validateCase(invalidCase);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.keyword === "unevaluatedProperties"));
});

test("rejects unsupported actions and missing action-specific fields", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const invalidSteps = [
    { action: "hover", locator: { role: "button" } },
    { action: "click", name: "Click", description: 'Test Step' },
    { action: "type", name: "Type", description: 'Test Step', locator: { label: "Email" } },
    { action: "fill", name: "Fill", description: 'Test Step', locator: { label: "Email" } },
    { action: "navigate", name: "Navigate", description: 'Test Step' },
    { action: "assertText", name: "Assert text", description: 'Test Step', locator: { role: "heading" } },
  ];
  for (const step of invalidSteps) {
    assert.equal(validateCase({ ...exampleCase, steps: [step] }).valid, false);
  }
});

test("requires a protocol and a valid navigation address", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  for (const url of [
    "example.com/sign-in",
    "localhost:3000/sign-in",
  ]) {
    assert.deepEqual(
      validateCase({ ...exampleCase, steps: [{ action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url }] }),
      { valid: true },
    );
  }
  for (const url of [
    "/sign-in",
    "../sign-in",
    "//example.com/sign-in",
    "ftp://example.com/sign-in",
    "javascript:alert(1)",
    "https://",
    "https:example.com/sign-in",
  ]) {
    const result = validateCase({
      ...exampleCase,
      steps: [{ action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url }],
    });
    assert.equal(result.valid, false, `Expected ${url} to be rejected.`);
    assert.ok(
      result.issues.some(
        (issue) =>
          issue.path === "/steps/0/url" &&
          (issue.keyword === "pattern" || issue.keyword === "invalidNavigationUrl"),
      ),
      `Expected ${url} to report a navigation URL issue.`,
    );
  }
  const missingHost = validateCase({
    ...exampleCase,
    steps: [{ action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "https://" }],
  });
  assert.ok(
    missingHost.issues.some(
      (issue) =>
        issue.path === "/steps/0/url" &&
        issue.keyword === "invalidNavigationUrl",
    ),
  );
});

test("requires selectOption to use exactly one of value or label", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const locator = { label: "Region" };
  for (const selection of [{}, { value: "CA", label: "Canada" }]) {
    const result = validateCase({
      ...exampleCase,
      steps: [{ action: "selectOption", name: "Select option", description: 'Test Step', locator, ...selection }],
    });
    assert.equal(result.valid, false);
  }
  for (const selection of [{ value: "CA" }, { label: "Canada" }]) {
    assert.deepEqual(validateCase({
      ...exampleCase,
      steps: [{ action: "selectOption", name: "Select option", description: 'Test Step', locator, ...selection }],
    }), { valid: true });
  }
});

test("validates wait-list shapes and timeout/delay bounds", () => {
  const actionCase = readFixture("../examples/cases/action-contract.json");
  const click = actionCase.steps[1];
  const invalidCases = [
    { ...click, before: [{ waitForState: "load" }] },
    { ...click, before: [{ delay: 0 }] },
    { ...click, before: [{ delay: 30001 }] },
    { ...click, before: [{ waitFor: { label: "Email" }, timeout: 0 }] },
    { ...click, timeout: 1.5 },
  ];
  for (const step of invalidCases) {
    assert.equal(validateCase({ ...actionCase, steps: [step] }).valid, false);
  }
});

test("accepts before and after wait lists on navigation and assertion steps", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const waitList = [{ delay: 10 }];
  const steps = [
    { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.test", before: waitList, after: waitList },
    { action: "assertText", name: "Assert text", description: 'Test Step', locator: { role: "heading" }, expected: { default: "Welcome" }, before: waitList, after: waitList },
    { action: "assertHtml", name: "Assert HTML", description: 'Test Step', locator: { role: "main" }, expected: { default: "<h1>Welcome</h1>" }, before: waitList, after: waitList },
    { action: "assertValue", name: "Assert value", description: 'Test Step', locator: { role: "textbox" }, expected: { default: "tester@example.test" }, before: waitList, after: waitList },
  ];
  assert.deepEqual(validateCase({ ...exampleCase, steps }), { valid: true });
});

test("rejects invalid and duplicate canonical locale keys in expected values", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const makeCase = (locales) => ({
    ...exampleCase,
    steps: [{
      action: "assertText", name: "Assert text", description: 'Test Step',
      locator: { role: "heading" },
      expected: { default: "Welcome", locales },
    }],
  });
  const invalidLocale = validateCase(makeCase({ "en__CA": "Welcome" }));
  assert.equal(invalidLocale.valid, false);
  assert.ok(invalidLocale.issues.some((issue) => issue.keyword === "invalidLocale"));
  const duplicateLocale = validateCase(makeCase({ "en-us": "Hello", "en-US": "Hello" }));
  assert.equal(duplicateLocale.valid, false);
  assert.ok(duplicateLocale.issues.some((issue) => issue.keyword === "duplicateLocale"));
});

test("accepts scalar variable definitions with optional same-type locale variants", () => {
  const variables = {
    greeting: { default: "Hello", locales: { "fr-CA": "Bonjour" } },
    retries: { default: 3, locales: { "fr-CA": 4 } },
    enabled: { default: true, locales: { "fr-CA": false } },
  };
  const plan = { ...planWithReferences(), variables };
  const exampleCase = { version: 1, id: "variable-test", variables, steps: [] };
  assert.deepEqual(validatePlan(plan), { valid: true });
  assert.deepEqual(validateCase(exampleCase), { valid: true });
});

test("accepts protected environment references only for text variable definitions", () => {
  const variables = {
    password: { default: { env: "TEST_PASSWORD" }, locales: { "fr-CA": { env: "TEST_PASSWORD_FR" } } },
    greeting: { default: "Hello", locales: { "fr-CA": { env: "TEST_GREETING_FR" } } },
  };
  assert.deepEqual(validatePlan({ ...planWithReferences(), variables }), { valid: true });
  assert.deepEqual(validateCase({ version: 1, id: "protected-variable-test", variables, steps: [] }), { valid: true });
  for (const invalid of [
    { password: { default: { env: "" } } },
    { password: { default: { env: "TEST_PASSWORD", extra: true } } },
    { password: { default: {} } },
    { attempts: { default: 3, locales: { "fr-CA": { env: "TEST_ATTEMPTS" } } } },
    { enabled: { default: true, locales: { "fr-CA": { env: "TEST_ENABLED" } } } },
  ]) {
    assert.equal(validatePlan({ ...planWithReferences(), variables: invalid }).valid, false);
    assert.equal(validateCase({ version: 1, id: "protected-variable-test", variables: invalid, steps: [] }).valid, false);
  }
});

test("rejects invalid variable definitions in plans and cases", () => {
  const invalidVariables = [
    { greeting: {} },
    { greeting: { default: null } },
    { greeting: { default: ["Hello"] } },
    { greeting: { default: { value: "Hello" } } },
    { greeting: { default: "Hello", locales: { "fr-CA": 3 } } },
    { greeting: { default: 3, locales: { "fr-CA": false } } },
    { greeting: { default: true, locales: { "fr-CA": "false" } } },
    { greeting: { default: "Hello", extra: true } },
    { "": { default: "Hello" } },
  ];
  for (const variables of invalidVariables) {
    assert.equal(validatePlan({ ...planWithReferences(), variables }).valid, false);
    assert.equal(
      validateCase({ version: 1, id: "variable-test", variables, steps: [] }).valid,
      false,
    );
  }
});

test("rejects invalid and duplicate canonical locale keys in variable definitions", () => {
  const invalidLocale = {
    greeting: { default: "Hello", locales: { "en__CA": "Hello" } },
  };
  const duplicateLocale = {
    greeting: {
      default: "Hello",
      locales: { "en-us": "Hello", "en-US": "Hello" },
    },
  };
  for (const variables of [invalidLocale, duplicateLocale]) {
    const planResult = validatePlan({ ...planWithReferences(), variables });
    const caseResult = validateCase({
      version: 1,
      id: "variable-test",
      variables,
      steps: [],
    });
    assert.equal(planResult.valid, false);
    assert.equal(caseResult.valid, false);
    const keyword = variables === invalidLocale ? "invalidLocale" : "duplicateLocale";
    assert.ok(planResult.issues.some((issue) => issue.keyword === keyword));
    assert.ok(caseResult.issues.some((issue) => issue.keyword === keyword));
  }
});

test("accepts named case data sets with scalar variable definitions", () => {
  const result = validateCase({
    version: 1,
    id: "data-set-case",
    variables: { email: { default: "case@example.test" } },
    dataSets: {
      default: {
        email: { default: "default@example.test" },
      },
      standard: {
          email: { default: "standard@example.test", locales: { "fr-CA": "standard-fr@example.test" } },
          attempts: { default: 3 },
          enabled: { default: true },
      },
      empty: {},
    },
    steps: [],
  });
  assert.deepEqual(result, { valid: true });
});

test("rejects invalid case data sets", () => {
  const baseCase = { version: 1, id: "data-set-case", steps: [] };
  const invalidDataSets = [
    {},
    { standard: {} },
    { default: { email: { default: ["not scalar"] } } },
    { default: { email: { default: "Email", locales: { "en-us": "Email", "en-US": "Email" } } } },
  ];
  for (const dataSets of invalidDataSets) {
    assert.equal(validateCase({ ...baseCase, dataSets }).valid, false);
  }
});

test("accepts stable shared-step group IDs and ordinary case calls", () => {
  const plan = readFixture("../examples/shared-step-plan.json");
  const caseFile = readFixture("../examples/cases/shared-step-call.json");
  assert.deepEqual(validatePlan(plan), { valid: true });
  assert.deepEqual(validateCase(caseFile), { valid: true });
  assert.deepEqual(validatePlanBundle(plan, [caseFile]), { valid: true });
});

test("rejects private shared-step definitions", () => {
  const privateVariables = validatePlan({
    ...planWithReferences(),
    sharedSteps: { "sign-in": [{ action: "type", name: "Type", description: 'Test Step', variables: { email: { default: "private@example.test" } } }] },
  });
  assert.equal(privateVariables.valid, false);
  assert.ok(privateVariables.issues.some((issue) => issue.path === "/sharedSteps/sign-in/0/variables" && issue.keyword === "sharedStepVariables"));
});

test("rejects unknown and nested shared-step group calls", () => {
  const nested = validatePlan({
    ...planWithReferences(),
    sharedSteps: { "sign-in": [{ action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "another-group" }] },
  });
  assert.equal(nested.valid, false);
  assert.ok(nested.issues.some((issue) => issue.path === "/sharedSteps/sign-in/0/action" && issue.keyword === "nestedSharedSteps"));
  const plan = { ...planWithReferences("cases/sign-in.json"), sharedSteps: { "sign-in": [] }, sharedStepsDescriptions: { "sign-in": "Sign in" } };
  const unknown = validatePlanBundle(plan, [{
    version: 1,
    id: "sign-in-case",
    steps: [{ action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "missing" }],
  }]);
  assert.equal(unknown.valid, false);
  assert.ok(unknown.issues.some((issue) => issue.path === "/caseFiles/0/steps/0/id" && issue.keyword === "unknownSharedSteps"));
});

test("expands shared-step calls in authored order with caller and inner-step identity", () => {
  const result = expandCaseSharedSteps({
    case: {
      version: 1,
      id: "checkout",
      steps: [
        { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.test/start" },
        { action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "sign-in" },
        { action: "click", name: "Click", description: 'Test Step', locator: { css: "#continue" } },
      ],
    },
    sharedSteps: { "sign-in": [
        { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.test/sign-in" },
        { action: "type", name: "Type", description: 'Test Step', locator: { css: "#email" }, text: "{{email}}" },
      ],
    },
  });
  assert.equal(result.expanded, true);
  if (!result.expanded) {
    return;
  }
  assert.deepEqual(result.steps.map((step) => ({
    action: step.step.action,
    name: step.step.name,
    description: step.step.description,
    caseStepIndex: step.caseStepIndex,
    sharedStepId: step.sharedStepId,
    sharedStepIndex: step.sharedStepIndex,
  })), [
    { action: "navigate", name: "Navigate", description: 'Test Step', caseStepIndex: 0, sharedStepId: undefined, sharedStepIndex: undefined },
    { action: "navigate", name: "Navigate", description: 'Test Step', caseStepIndex: 1, sharedStepId: "sign-in", sharedStepIndex: 0 },
    { action: "type", name: "Type", description: 'Test Step', caseStepIndex: 1, sharedStepId: "sign-in", sharedStepIndex: 1 },
    { action: "click", name: "Click", description: 'Test Step', caseStepIndex: 2, sharedStepId: undefined, sharedStepIndex: undefined },
  ]);
});

test("prepares expanded shared steps with the calling case and selected data-set context", () => {
  const result = prepareCaseSharedSteps({
    case: {
      version: 1,
      id: "sign-in",
      variables: { email: { default: "case@example.test" } },
      steps: [{ action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "sign-in" }],
    },
    sharedSteps: { "sign-in": [{ action: "type", name: "Type", description: 'Test Step', locator: { css: "#email" }, text: "{{email}}" }] },
    locale: "fr-CA",
    dataSetVariables: { email: { default: "data@example.test", locales: { "fr-CA": "data-fr@example.test" } } },
  });
  assert.equal(result.prepared, true);
  if (!result.prepared) {
    return;
  }
  assert.equal(result.case.steps.length, 1);
  assert.equal(result.case.steps[0].text, "data-fr@example.test");
  assert.deepEqual(result.steps[0], {
    caseStepIndex: 0,
    sharedStepId: "sign-in",
    sharedStepIndex: 0,
    step: { action: "type", name: "Type", description: 'Test Step', locator: { css: "#email" }, text: "data-fr@example.test" },
  });
});

test("reports unknown and nested shared-step calls without starting execution", () => {
  assert.deepEqual(expandCaseSharedSteps({
    case: { version: 1, id: "sign-in", steps: [{ action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "missing" }] },
    sharedSteps: {},
  }), {
    expanded: false,
    path: "/steps/0/id",
    reason: "unknownSharedSteps",
    message: "No shared steps named \"missing\" are available in this plan.",
  });
  assert.deepEqual(expandCaseSharedSteps({
    case: { version: 1, id: "sign-in", steps: [{ action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "outer" }] },
    sharedSteps: { outer: [{ action: "sharedSteps", name: "Shared Steps", description: 'Test Step', id: "inner" }] },
  }), {
    expanded: false,
    path: "/sharedSteps/outer/0/action",
    reason: "nestedSharedSteps",
    message: "Shared steps cannot call other shared steps.",
  });
});

test("selects default data and layers an explicit set without changing the case", () => {
  const dataSets = [
    { name: "canada", variables: { email: { default: "canada@example.test", locales: { "fr-CA": "canada-fr@example.test" } } } },
    { name: "empty", variables: {} },
  ];
  const caseFile = {
    version: 1,
    id: "sign-in",
    dataSets: { default: { email: { default: "default@example.test" }, note: { default: "default note" } } },
    steps: [],
  };
  assert.deepEqual(selectCaseDataSet({ case: caseFile, dataSets }), {
    selected: true,
    source: "default",
    variables: caseFile.dataSets.default,
  });
  assert.deepEqual(selectCaseDataSet({ case: caseFile, dataSets, selectedDataSet: "canada" }), {
    selected: true,
    name: "canada",
    source: "selected",
    variables: {
      email: { default: "canada@example.test", locales: { "fr-CA": "canada-fr@example.test" } },
      note: { default: "default note" },
    },
  });
  assert.deepEqual(selectCaseDataSet({ case: { version: 1, id: "no-default", steps: [] }, dataSets }), {
    selected: true,
  });
  assert.deepEqual(caseFile, {
    version: 1,
    id: "sign-in",
    dataSets: { default: { email: { default: "default@example.test" }, note: { default: "default note" } } },
    steps: [],
  });
  assert.deepEqual(resolveVariable({
    name: "note",
    locale: "en-CA",
    dataSetVariables: { ...caseFile.dataSets.default, ...dataSets[0].variables },
  }), { resolved: true, value: "default note", source: "dataSet" });
});

test("rejects an unknown selected data set with a clear preflight error", () => {
  assert.deepEqual(selectCaseDataSet({
    case: { version: 1, id: "sign-in", dataSets: { default: {} }, steps: [] },
    dataSets: [{ name: "canada", variables: {} }],
    selectedDataSet: "missing",
  }), {
    selected: false,
    reason: "unknownDataSet",
    message: "No data set named \"missing\" is available for this case.",
  });
});

test("resolves variables from the narrowest scope without merging locale variants", () => {
  const result = resolveVariable({
    name: "greeting",
    locale: "fr-CA",
    planVariables: {
      greeting: { default: "Plan", locales: { "fr-CA": "Plan French" } },
      attempts: { default: 3 },
      enabled: { default: true },
    },
    caseVariables: {
      greeting: { default: "Case" },
      attempts: { default: 4 },
    },
    stepVariables: {
      greeting: { default: "Step", locales: { "fr-CA": "Step French" } },
    },
  });
  assert.deepEqual(result, { resolved: true, value: "Step French", source: "step" });
  assert.deepEqual(resolveVariable({
    name: "attempts",
    locale: "fr-CA",
    planVariables: { attempts: { default: 3 } },
    caseVariables: { attempts: { default: 4 } },
  }), { resolved: true, value: 4, source: "case" });
  assert.deepEqual(resolveVariable({
    name: "enabled",
    locale: "fr-CA",
    planVariables: { enabled: { default: true } },
  }), { resolved: true, value: true, source: "plan" });
  assert.deepEqual(resolveVariable({
    name: "greeting",
    locale: "fr-CA",
    planVariables: { greeting: { default: "Plan" } },
    caseVariables: { greeting: { default: "Case" } },
    dataSetVariables: { greeting: { default: "Data set", locales: { "fr-CA": "Data-set French" } } },
  }), { resolved: true, value: "Data-set French", source: "dataSet" });
  assert.deepEqual(resolveVariable({
    name: "greeting",
    locale: "fr-CA",
    stepVariables: { greeting: { default: "Step" } },
    dataSetVariables: { greeting: { default: "Data set" } },
  }), { resolved: true, value: "Step", source: "step" });
});

test("uses the selected definition default when its locale variant is absent", () => {
  const result = resolveVariable({
    name: "greeting",
    locale: "fr-CA",
    planVariables: {
      greeting: { default: "Plan", locales: { "fr-CA": "Plan French" } },
    },
    caseVariables: { greeting: { default: "Case" } },
  });
  assert.deepEqual(result, { resolved: true, value: "Case", source: "case" });
});

test("keeps selected protected values unresolved during preparation", () => {
  assert.deepEqual(resolveVariable({
    name: "password",
    locale: "fr-CA",
    planVariables: { password: { default: "ordinary-plan-value" } },
    dataSetVariables: {
      password: { default: { env: "TEST_PASSWORD" }, locales: { "fr-CA": { env: "TEST_PASSWORD_FR" } } },
    },
  }), {
    resolved: true,
    value: { env: "TEST_PASSWORD_FR" },
    source: "dataSet",
  });
  assert.deepEqual(prepareCase({
    case: {
      version: 1,
      id: "protected-variable-case",
      steps: [{ action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#password" }, value: "{{password}}" }],
    },
    locale: "fr-CA",
    dataSetVariables: {
      password: { default: { env: "TEST_PASSWORD" }, locales: { "fr-CA": { env: "TEST_PASSWORD_FR" } } },
    },
  }), {
    prepared: false,
    path: "/steps/0/value",
    reason: "unresolvedProtectedValue",
    message: "Required environment variable \"TEST_PASSWORD_FR\" is not available.",
    environmentVariable: "TEST_PASSWORD_FR",
  });
  assert.deepEqual(prepareCase({
    case: {
      version: 1,
      id: "protected-variable-case",
      steps: [{ action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#password" }, value: "{{password}}" }],
    },
    locale: "fr-CA",
    environment: { TEST_PASSWORD_FR: "not-a-real-password" },
    dataSetVariables: {
      password: { default: { env: "TEST_PASSWORD" }, locales: { "fr-CA": { env: "TEST_PASSWORD_FR" } } },
    },
  }), {
    prepared: true,
    case: {
      version: 1,
      id: "protected-variable-case",
      steps: [{ action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#password" }, value: "not-a-real-password" }],
    },
    protectedValues: ["not-a-real-password"],
  });
});

test("resolves only the selected protected environment value from a supplied map", () => {
  const environment = Object.create({ INHERITED_VALUE: "must-not-be-used" });
  Object.defineProperty(environment, "UNSELECTED_VALUE", {
    get() { throw new Error("An unselected environment value must not be read."); },
  });
  environment.TEST_PASSWORD = "not-a-real-password";
  environment.TEST_EMPTY = "";
  assert.deepEqual(resolveEnvironmentValue({
    value: { env: "TEST_PASSWORD" },
    environment,
  }), {
    resolved: true,
    value: "not-a-real-password",
    environmentVariable: "TEST_PASSWORD",
  });
  assert.deepEqual(resolveEnvironmentValue({
    value: { env: "TEST_EMPTY" },
    environment,
  }), {
    resolved: true,
    value: "",
    environmentVariable: "TEST_EMPTY",
  });
  assert.deepEqual(resolveEnvironmentValue({
    value: { env: "MISSING_VALUE" },
    environment,
  }), {
    resolved: false,
    reason: "missingEnvironmentVariable",
    environmentVariable: "MISSING_VALUE",
    message: "Required environment variable \"MISSING_VALUE\" is not available.",
  });
  assert.deepEqual(resolveEnvironmentValue({
    value: { env: "INHERITED_VALUE" },
    environment,
  }), {
    resolved: false,
    reason: "missingEnvironmentVariable",
    environmentVariable: "INHERITED_VALUE",
    message: "Required environment variable \"INHERITED_VALUE\" is not available.",
  });
});

test("matches canonical locale keys and reports missing variables", () => {
  assert.deepEqual(resolveVariable({
    name: "greeting",
    locale: "fr-CA",
    planVariables: { greeting: { default: "Hello", locales: { "fr-ca": "Bonjour" } } },
  }), { resolved: true, value: "Bonjour", source: "plan" });
  assert.deepEqual(resolveVariable({
    name: "missing",
    locale: "en-CA",
    planVariables: { greeting: { default: "Hello" } },
  }), {
    resolved: false,
    reason: "missingVariable",
    message: "No variable named \"missing\" is defined in step, case, or plan scope.",
  });
  assert.equal(resolveVariable({
    name: "Greeting",
    locale: "en-CA",
    planVariables: { greeting: { default: "Hello" } },
  }).resolved, false);
});

test("reports an invalid resolver locale without throwing", () => {
  assert.deepEqual(resolveVariable({
    name: "greeting",
    locale: "en__CA",
    planVariables: { greeting: { default: "Hello" } },
  }), {
    resolved: false,
    reason: "invalidLocale",
    message: "Locale must be a well-formed BCP 47 language tag, such as en-CA.",
  });
});

test("prepares supported variable references without mutating the source step", () => {
  const step = {
    action: "fill", name: "Fill", description: 'Test Step',
    locator: { label: "Attempts" },
    value: "{{attempts}}",
    variables: { attempts: { default: 4 } },
  };
  const result = prepareCaseStep({ step, stepIndex: 2, locale: "fr-CA" });
  assert.deepEqual(result, {
    prepared: true,
    step: {
      action: "fill", name: "Fill", description: 'Test Step',
      locator: { label: "Attempts" },
      value: "4",
      variables: { attempts: { default: 4 } },
    },
  });
  assert.deepEqual(step.value, "{{attempts}}");
});

test("prepares navigation, selection, and assertion reference fields", () => {
  const planVariables = {
    baseUrl: { default: "example.invalid" },
    region: { default: 3 },
    expected: { default: true, locales: { "fr-CA": false } },
    label: { default: "Email address" },
  };
  assert.deepEqual(prepareCaseStep({
    step: { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "{{baseUrl}}" },
    stepIndex: 0,
    locale: "fr-CA",
    planVariables,
  }), {
    prepared: true,
    step: { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.invalid" },
  });
  assert.deepEqual(prepareCaseStep({
    step: { action: "selectOption", name: "Select option", description: 'Test Step', locator: { label: "Region" }, value: "{{region}}" },
    stepIndex: 1,
    locale: "fr-CA",
    planVariables,
  }), {
    prepared: true,
    step: { action: "selectOption", name: "Select option", description: 'Test Step', locator: { label: "Region" }, value: "3" },
  });
  assert.deepEqual(prepareCaseStep({
    step: {
      action: "assertValue", name: "Assert value", description: 'Test Step',
      locator: { label: "Email" },
      expected: {
        default: "{{expected}}",
        locales: { "fr-CA": "{{expected}}" },
      },
      associatedLabel: { default: "{{label}}" },
    },
    stepIndex: 2,
    locale: "fr-CA",
    planVariables,
  }), {
    prepared: true,
    step: {
      action: "assertValue", name: "Assert value", description: 'Test Step',
      locator: { label: "Email" },
      expected: { default: "false" },
      associatedLabel: { default: "Email address" },
    },
  });
});

test("an assertion locale override takes precedence over the default template", () => {
  for (const action of ["assertText", "assertHtml", "assertValue"]) {
    const result = prepareCaseStep({
      step: { action, expected: { default: "{{message}}", locales: { "fr-CA": "ancien" } }, associatedLabel: { default: "{{label}}", locales: { "fr-CA": "ancienne" } } },
      stepIndex: 0,
      locale: "fr-CA",
      planVariables: { message: { default: "Hello", locales: { "fr-CA": "Bonjour" } }, label: { default: "Name", locales: { "fr-CA": "Nom" } } },
    });
    assert.equal(result.prepared, true);
    assert.deepEqual(result.step.expected, { default: "ancien" });
    assert.deepEqual(result.step.associatedLabel, { default: "ancienne" });
  }
});

test("reports the source field for an unresolved prepared reference", () => {
  assert.deepEqual(prepareCaseStep({
    step: { action: "type", name: "Type", description: 'Test Step', locator: { label: "Email" }, text: "{{missing}}" },
    stepIndex: 4,
    locale: "en-CA",
  }), {
    prepared: false,
    path: "/steps/4/text",
    reason: "missingVariable",
    message: "No variable named \"missing\" is defined in step, case, or plan scope.",
  });
});

test("prepares every case step before runner integration", () => {
  const result = prepareCase({
    case: {
      version: 1,
      id: "prepared-case",
      variables: { email: { default: "case@example.invalid" } },
      steps: [
        { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "{{baseUrl}}" },
        {
          action: "fill", name: "Fill", description: 'Test Step',
          locator: { label: "Email" },
          value: "{{email}}",
          variables: { email: { default: "step@example.invalid" } },
        },
      ],
    },
    locale: "en-CA",
    planVariables: { baseUrl: { default: "example.invalid" } },
  });
  assert.equal(result.prepared, true);
  if (!result.prepared) {
    return;
  }
  assert.equal(result.case.steps[0].url, "example.invalid");
  assert.equal(result.case.steps[1].value, "step@example.invalid");
});

test("prepares a case with selected data-set values before browser work", () => {
  const selection = selectCaseDataSet({
    case: { version: 1, id: "sign-in", dataSets: { default: {} }, steps: [] },
    dataSets: [{ name: "canada", variables: { email: { default: "canada@example.test", locales: { "fr-CA": "canada-fr@example.test" } } } }],
    selectedDataSet: "canada",
  });
  assert.equal(selection.selected, true);
  if (!selection.selected) {
    return;
  }
  const prepared = prepareCase({
    case: {
      version: 1,
      id: "sign-in",
      variables: { email: { default: "case@example.test" } },
      steps: [{ action: "fill", name: "Fill", description: 'Test Step', locator: { label: "Email" }, value: "{{email}}" }],
    },
    locale: "fr-CA",
    dataSetVariables: selection.variables,
  });
  assert.equal(prepared.prepared, true);
  if (!prepared.prepared) {
    return;
  }
  assert.equal(prepared.case.steps[0].value, "canada-fr@example.test");
});

test("reports the first unresolved reference and revalidates prepared values", () => {
  const missing = prepareCase({
    case: {
      version: 1,
      id: "missing-variable",
      steps: [
        { action: "type", name: "Type", description: 'Test Step', locator: { label: "Email" }, text: "{{missing}}" },
        { action: "fill", name: "Fill", description: 'Test Step', locator: { label: "Password" }, value: "{{alsoMissing}}" },
      ],
    },
    locale: "en-CA",
  });
  assert.deepEqual(missing, {
    prepared: false,
    path: "/steps/0/text",
    reason: "missingVariable",
    message: "No variable named \"missing\" is defined in step, case, or plan scope.",
  });
  const invalidUrl = prepareCase({
    case: {
      version: 1,
      id: "invalid-url",
      steps: [{ action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "{{baseUrl}}" }],
    },
    locale: "en-CA",
    planVariables: { baseUrl: { default: "invalid host" } },
  });
  assert.equal(invalidUrl.prepared, false);
  if (invalidUrl.prepared) {
    return;
  }
  assert.equal(invalidUrl.reason, "invalidPreparedCase");
  assert.equal(invalidUrl.path, "/steps/0/url");
});

test("accepts variable references in agreed action and assertion fields", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const steps = [
    { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "{{baseUrl}}" },
    { action: "type", name: "Type", description: 'Test Step', locator: { label: "Email" }, text: "{{email}}" },
    { action: "fill", name: "Fill", description: 'Test Step', locator: { label: "Password" }, value: "{{password}}" },
    { action: "selectOption", name: "Select option", description: 'Test Step', locator: { label: "Region" }, value: "{{region}}" },
    { action: "selectOption", name: "Select option", description: 'Test Step', locator: { label: "Language" }, label: "{{language}}" },
    {
      action: "assertText", name: "Assert text", description: 'Test Step',
      locator: { role: "heading" },
      expected: { default: "{{heading}}", locales: { "fr-CA": "{{headingFr}}" } },
    },
    {
      action: "assertValue", name: "Assert value", description: 'Test Step',
      locator: { label: "Email" },
      expected: { default: "{{email}}" },
      associatedLabel: { default: "{{emailLabel}}" },
    },
  ];
  assert.deepEqual(validateCase({ ...exampleCase, steps }), { valid: true });
});

test("rejects malformed variable references in supported fields", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const invalidSteps = [
    { action: "navigate", name: "Navigate", description: 'Test Step', url: { var: "" } },
    { action: "type", name: "Type", description: 'Test Step', locator: { label: "Email" }, text: { var: 3 } },
    { action: "fill", name: "Fill", description: 'Test Step', locator: { label: "Email" }, value: { var: "email", extra: true } },
    { action: "selectOption", name: "Select option", description: 'Test Step', locator: { label: "Region" }, value: { variable: "region" } },
    {
      action: "assertText", name: "Assert text", description: 'Test Step',
      locator: { role: "heading" },
      expected: { default: { var: "heading", extra: true } },
    },
  ];
  for (const step of invalidSteps) {
    assert.equal(validateCase({ ...exampleCase, steps: [step] }).valid, false);
  }
});

test("rejects legacy whole-field variable objects in authored steps", () => {
  const common = { description: "Test Step", locator: { label: "Field" } };
  const steps = [
    { action: "navigate", name: "Navigate", description: "Test Step", protocol: "https://", url: { var: "site" } },
    { action: "type", name: "Type", ...common, text: { var: "value" } },
    { action: "fill", name: "Fill", ...common, value: { var: "value" } },
    { action: "selectOption", name: "Select option", ...common, value: { var: "value" } },
    { action: "assertText", name: "Assert text", ...common, expected: { default: { var: "value" } } },
  ];
  for (const step of steps) {
    assert.equal(validateCase({ version: 1, id: "example", steps: [step] }).valid, false);
    assert.equal(prepareCaseStep({ step, stepIndex: 0, locale: "en-CA" }).prepared, false);
  }
});

test("rejects variable references outside agreed fields and deprecated navigation completion", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const invalidSteps = [
    { action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.invalid", waitUntil: "networkidle" },
    { action: "click", name: "Click", description: 'Test Step', locator: { role: { var: "buttonRole" } } },
    { action: "type", name: "Type", description: 'Test Step', locator: { label: "Email" }, text: "email", timeout: { var: "timeout" } },
    { action: "fill", name: "Fill", description: 'Test Step', locator: { label: "Email" }, value: "email", scrollIntoView: { var: "scroll" } },
    {
      action: "assertText", name: "Assert text", description: 'Test Step',
      locator: { role: "heading" },
      expected: { default: "Welcome" },
      soft: { var: "soft" },
    },
  ];
  for (const step of invalidSteps) {
    assert.equal(validateCase({ ...exampleCase, steps: [step] }).valid, false);
  }
});

test("accepts step-level variable definitions with same-type locale variants", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const result = validateCase({
    ...exampleCase,
    steps: [{
      action: "fill", name: "Fill", description: 'Test Step',
      locator: { label: "Email" },
      value: "tester@example.invalid",
      variables: {
        email: {
          default: "tester@example.invalid",
          locales: { "fr-CA": "testeur@example.invalid" },
        },
        retries: { default: 3 },
      },
    }],
  });
  assert.deepEqual(result, { valid: true });
});

test("rejects invalid step-level variable definitions and locale keys", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const invalidVariables = [
    { email: { default: "tester@example.invalid", locales: { "fr-CA": 3 } } },
    { email: { default: "tester@example.invalid", locales: { "en__CA": "tester@example.invalid" } } },
    { email: { default: "tester@example.invalid", locales: { "en-us": "tester@example.invalid", "en-US": "tester@example.invalid" } } },
  ];
  for (const variables of invalidVariables) {
    const result = validateCase({
      ...exampleCase,
      steps: [{
        action: "fill", name: "Fill", description: 'Test Step',
        locator: { label: "Email" },
        value: "tester@example.invalid",
        variables,
      }],
    });
    assert.equal(result.valid, false);
  }
});

test("accepts accessibility failure policy on plan and case settings", () => {
  const plan = readFixture("../examples/checkout-plan.json");
  plan.defaults.accessibility = { failOnViolation: true };
  assert.deepEqual(validatePlan(plan), { valid: true });
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  exampleCase.settings = { accessibility: { failOnViolation: true } };
  assert.deepEqual(validateCase(exampleCase), { valid: true });
});

test("rejects a locator object that combines strategies", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  const result = validateCase({
    ...exampleCase,
    steps: [{ locator: { role: "button", css: "#submit" } }],
  });
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/steps/0/locator" && issue.keyword === "oneOf",
    ),
  );
});

test("rejects unsupported browser types in plan and case settings", () => {
  const plan = readFixture("../examples/checkout-plan.json");
  plan.defaults.browser.type = "firefox";
  const planResult = validatePlan(plan);
  assert.equal(planResult.valid, false);
  assert.ok(
    planResult.issues.some(
      (issue) => issue.path === "/defaults/browser/type" && issue.keyword === "const",
    ),
  );
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  exampleCase.settings = { browser: { type: "webkit" } };
  const caseResult = validateCase(exampleCase);
  assert.equal(caseResult.valid, false);
  assert.ok(
    caseResult.issues.some(
      (issue) => issue.path === "/settings/browser/type" && issue.keyword === "const",
    ),
  );
});

test("rejects an unsupported plan version", () => {
  const plan = readFixture("../examples/checkout-plan.json");
  plan.version = 2;
  assert.doesNotThrow(() => validatePlan(plan));
  const result = validatePlan(plan);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/version" && issue.keyword === "const",
    ),
  );
});

test("rejects an unsupported case version", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  exampleCase.version = 2;
  const result = validateCase(exampleCase);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/version" && issue.keyword === "const",
    ),
  );
});

test("returns a schema issue for an invalid case without throwing", () => {
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  exampleCase.steps = "not-an-array";
  assert.doesNotThrow(() => validateCase(exampleCase));
  const result = validateCase(exampleCase);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/steps" && issue.keyword === "type",
    ),
  );
});

test("returns issues for a non-object input instead of throwing", () => {
  assert.doesNotThrow(() => validatePlan(null));
  const result = validatePlan(null);
  assert.equal(result.valid, false);
  assert.ok(result.issues.length > 0);
});

test("matches normalized relative paths and preserves the supplied file path", () => {
  const plan = planWithReferences("cases//./sub/../sign-in.json");
  const result = matchCaseReferences(plan, ["cases/sign-in.json"]);
  assert.deepEqual(result, {
    valid: true,
    matches: [
      {
        caseIndex: 0,
        reference: "cases//./sub/../sign-in.json",
        normalizedPath: "cases/sign-in.json",
        filePath: "cases/sign-in.json",
      },
    ],
  });
});

test("rejects a reference that escapes the plan directory", () => {
  const result = matchCaseReferences(planWithReferences("../outside.json"), []);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/cases/0/path" && issue.keyword === "pathEscapesPlan",
    ),
  );
});

test("detects duplicate references after path normalization", () => {
  const plan = planWithReferences(
    "cases/sign-in.json",
    "cases/sub/../sign-in.json",
  );
  const result = matchCaseReferences(plan, ["cases/sign-in.json"]);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/cases/1/path" && issue.keyword === "duplicateReference",
    ),
  );
});

test("matches paths case-sensitively", () => {
  const result = matchCaseReferences(
    planWithReferences("cases/Login.json"),
    ["cases/login.json"],
  );
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some((issue) => issue.keyword === "missingReference"),
  );
});

test("reports an ambiguous match when imported paths normalize to the same path", () => {
  const result = matchCaseReferences(
    planWithReferences("cases/sign-in.json"),
    ["cases/sign-in.json", "cases/./sign-in.json"],
  );
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.keyword === "ambiguousMatch"));
});

test("ignores imported files that the plan does not reference", () => {
  const result = matchCaseReferences(
    planWithReferences("cases/sign-in.json"),
    ["cases/sign-in.json", "unreferenced.json"],
  );
  assert.equal(result.valid, true);
  assert.equal(result.matches.length, 1);
});

test("returns successful matches when another case reference is missing", () => {
  const result = matchCaseReferences(
    planWithReferences("cases/sign-in.json", "cases/missing.json"),
    ["cases/sign-in.json"],
  );
  assert.equal(result.valid, false);
  assert.deepEqual(result.matches, [
    {
      caseIndex: 0,
      reference: "cases/sign-in.json",
      normalizedPath: "cases/sign-in.json",
      filePath: "cases/sign-in.json",
    },
  ]);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/cases/1/path" && issue.keyword === "missingReference",
    ),
  );
});

test("returns plan schema issues before attempting reference matching", () => {
  const invalidPlan = { version: 1, cases: [{ path: "cases/sign-in.json" }] };
  const result = matchCaseReferences(invalidPlan, ["cases/sign-in.json"]);
  assert.equal(result.valid, false);
  assert.equal(result.matches.length, 0);
  assert.ok(result.issues.some((issue) => issue.keyword === "required"));
});

test("validates parsed case files for a plan bundle", () => {
  const plan = planWithReferences("cases/sign-in.json");
  const exampleCase = readFixture("../examples/cases/sign-in.json");
  assert.deepEqual(validatePlanBundle(plan, [exampleCase]), { valid: true });
});

test("reports case schema issues under the matching parsed case index", () => {
  const plan = planWithReferences("cases/sign-in.json");
  const invalidCase = readFixture("../examples/cases/sign-in.json");
  invalidCase.steps = "not-an-array";
  const result = validatePlanBundle(plan, [invalidCase]);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/caseFiles/0/steps" && issue.keyword === "type",
    ),
  );
});

test("rejects duplicate case IDs within a plan bundle", () => {
  const plan = planWithReferences("cases/first.json", "cases/second.json");
  const firstCase = readFixture("../examples/cases/sign-in.json");
  const secondCase = {
    ...firstCase,
    steps: [{ action: "click", name: "Click", description: 'Test Step', locator: { role: "button" } }],
  };
  const result = validatePlanBundle(plan, [firstCase, secondCase]);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) =>
        issue.path === "/caseFiles/1/id" && issue.keyword === "uniqueCaseId",
    ),
  );
});

test("requires one parsed case for each plan reference", () => {
  const plan = planWithReferences("cases/first.json", "cases/second.json");
  const firstCase = readFixture("../examples/cases/sign-in.json");
  const result = validatePlanBundle(plan, [firstCase]);
  assert.equal(result.valid, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.path === "/caseFiles" && issue.keyword === "caseCount",
    ),
  );
});

test("rejects duplicate named data sets in a plan bundle", () => {
  const plan = planWithReferences("cases/first.json", "cases/second.json");
  const firstCase = {
    version: 1,
    id: "first",
    dataSets: { default: {}, standard: {} },
    steps: [],
  };
  const duplicateName = validatePlanBundle(plan, [
    firstCase,
    {
      version: 1,
      id: "second",
      dataSets: { default: {}, standard: {} },
      steps: [],
    },
  ]);
  assert.equal(duplicateName.valid, false);
  assert.ok(duplicateName.issues.some((issue) => issue.path === "/caseFiles/1/dataSets/standard" && issue.keyword === "duplicateDataSetName"));
});

test("accepts known axe tags, empty lists, and omitted lists at plan and case scope", () => {
  for (const tags of [undefined, [], ["wcag2a"], ["wcag2a", "wcag2aa"], ["ACT", "cat.forms", "experimental"]]) {
    const accessibility = tags === undefined ? { enabled: true } : { enabled: true, tags };
    const plan = { ...planWithReferences("case.json"), defaults: { accessibility } };
    const exampleCase = { version: 1, id: "tag-test", settings: { accessibility }, steps: [] };
    assert.deepEqual(validatePlan(plan), { valid: true });
    assert.deepEqual(validateCase(exampleCase), { valid: true });
  }
});

test("rejects unknown and incorrectly cased axe tags at the offending array item", () => {
  for (const tag of ["wcag2aaa-typo", "WCAG2A", "wcag2a ", "", "not-a-real-tag"]) {
    const plan = { ...planWithReferences(), defaults: { accessibility: { tags: ["wcag2a", tag] } } };
    const exampleCase = { version: 1, id: "tag-test", settings: { accessibility: { tags: ["wcag2a", tag] } }, steps: [] };
    const planResult = validatePlan(plan);
    const caseResult = validateCase(exampleCase);
    assert.equal(planResult.valid, false);
    assert.equal(caseResult.valid, false);
    assert.ok(planResult.issues.some((issue) => issue.path === "/defaults/accessibility/tags/1" && issue.keyword === "enum"));
    assert.ok(caseResult.issues.some((issue) => issue.path === "/settings/accessibility/tags/1" && issue.keyword === "enum"));
  }
});

test("rejects non-array tag configuration and non-string tag entries", () => {
  for (const tags of [null, "wcag2a", {}, 3, [null], [3], [{}]]) {
    const plan = { ...planWithReferences(), defaults: { accessibility: { tags } } };
    const exampleCase = { version: 1, id: "tag-test", settings: { accessibility: { tags } }, steps: [] };
    assert.equal(validatePlan(plan).valid, false);
    assert.equal(validateCase(exampleCase).valid, false);
  }
});

test("rejects repeated tags in either configuration scope", () => {
  const accessibility = { tags: ["wcag2a", "wcag2a"] };
  const planResult = validatePlan({ ...planWithReferences(), defaults: { accessibility } });
  const caseResult = validateCase({ version: 1, id: "tag-test", settings: { accessibility }, steps: [] });
  assert.equal(planResult.valid, false);
  assert.equal(caseResult.valid, false);
  assert.ok(planResult.issues.some((issue) => issue.keyword === "uniqueItems"));
  assert.ok(caseResult.issues.some((issue) => issue.keyword === "uniqueItems"));
});

test("preserves omitted, replacement, and clearing case tag lists without applying inheritance", () => {
  for (const settings of [undefined, { accessibility: {} }, { accessibility: { tags: ["cat.forms"] } }, { accessibility: { tags: [] } }]) {
    const plan = { ...planWithReferences("case.json"), defaults: { accessibility: { enabled: true, tags: ["wcag2a", "wcag2aa"] } } };
    const exampleCase = { version: 1, id: "tag-test", steps: [], ...(settings === undefined ? {} : { settings }) };
    const original = structuredClone({ plan, exampleCase });
    assert.deepEqual(validatePlanBundle(plan, [exampleCase]), { valid: true });
    assert.deepEqual({ plan, exampleCase }, original);
  }
  assert.equal("default" in planSchemaV1.$defs.accessibilitySettings.properties.tags, false);
  assert.equal("default" in caseSchemaV1.$defs.accessibilitySettings.properties.tags, false);
});

test("reports unknown case tags through bundle validation with the case-file path", () => {
  const plan = { ...planWithReferences("case.json"), defaults: { accessibility: { tags: ["wcag2a"] } } };
  const exampleCase = { version: 1, id: "tag-test", settings: { accessibility: { enabled: false, tags: ["misspelled-tag"] } }, steps: [] };
  const result = validatePlanBundle(plan, [exampleCase]);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.path === "/caseFiles/0/settings/accessibility/tags/0" && issue.keyword === "enum"));
});

test("publishes matching standalone axe 4.14.0 tag inventories", () => {
  assert.deepEqual(planSchemaV1.$defs.axeTag, caseSchemaV1.$defs.axeTag);
  assert.ok(planSchemaV1.$defs.axeTag.enum.includes("wcag2a"));
  assert.ok(planSchemaV1.$defs.axeTag.enum.includes("experimental"));
  assert.ok(planSchemaV1.$defs.axeTag.enum.includes("ACT"));
  assert.equal(new Set(planSchemaV1.$defs.axeTag.enum).size, planSchemaV1.$defs.axeTag.enum.length);
});
