import test from "node:test";
import assert from "node:assert/strict";
import { prepareCaseStep, resolveDateValue, validateCase, validatePlan, validatePlanBundle } from "../dist/index.js";

test("resolves today across a year boundary with an exact locale override", () => {
  const options = { base: "today", today: "2026-12-05", offsetDays: 29, format: "MM/dd/yyyy", locales: { "fr-CA": "yyyy-MM-dd" }, locale: "fr-CA" };
  assert.deepEqual(resolveDateValue(options), { resolved: true, value: "2027-01-03" });
  assert.deepEqual(resolveDateValue({ ...options, locale: "fr-FR" }), { resolved: true, value: "01/03/2027" });
});

test("handles negative offsets and leap days for static dates", () => {
  assert.deepEqual(resolveDateValue({ base: "2024-03-01", today: "2026-12-05", offsetDays: -1, format: "dd.MM.yyyy", locale: "en-CA" }), { resolved: true, value: "29.02.2024" });
});

test("rejects invalid dates, offsets and custom formats", () => {
  const options = { base: "2025-02-29", today: "2026-12-05", format: "MM/dd/yyyy", locale: "en-CA" };
  assert.equal(resolveDateValue(options).resolved, false);
  assert.equal(resolveDateValue({ ...options, base: "2025-02-28", offsetDays: 1.5 }).resolved, false);
  assert.equal(resolveDateValue({ ...options, base: "2025-02-28", format: "MM/dd/yy" }).resolved, false);
});

test("validates Date definitions in plan, case, data-set and step scopes", () => {
  const date = { type: "date", base: "today", offsetDays: 29, format: "MM/dd/yyyy", locales: { "fr-CA": "yyyy-MM-dd" } };
  assert.equal(validatePlan({ version: 1, id: "plan", cases: [], variables: { booking: date } }).valid, true);
  assert.equal(validateCase({ version: 1, id: "case", variables: { booking: { ...date, base: "2024-02-29", offsetDays: -1 } }, dataSets: { default: { booking: date } }, steps: [{ action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.invalid", variables: { booking: date } }] }).valid, true);
});

test("rejects invalid Date definitions and canonical duplicate locales", () => {
  const date = { type: "date", base: "today", format: "MM/dd/yyyy" };
  const invalid = [
    { ...date, base: "2025-02-29" },
    { ...date, offsetDays: 1.5 },
    { ...date, format: "MM/dd/yy" },
    { ...date, locales: { "fr-CA": "MM/dd/yy" } },
    { ...date, locales: { "fr-CA": "yyyy-MM-dd", "fr-ca": "dd/MM/yyyy" } },
    { ...date, extra: true },
  ];
  for (const definition of invalid) {
    assert.equal(validatePlan({ version: 1, id: "plan", cases: [], variables: { date: definition } }).valid, false);
    assert.equal(validateCase({ version: 1, id: "case", steps: [], variables: { date: definition } }).valid, false);
  }
});

test("prepares a localized Date variable using the supplied run date", () => {
  const result = prepareCaseStep({ step: { action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#date" }, value: "{{booking}}" }, stepIndex: 0, locale: "fr-CA", today: "2026-12-05", planVariables: { booking: { type: "date", base: "today", offsetDays: 29, format: "MM/dd/yyyy", locales: { "fr-CA": "yyyy-MM-dd" } } } });
  assert.equal(result.prepared, true);
  assert.equal(result.step.value, "2027-01-03");
});

test("requires a supplied run date for Today variables", () => {
  const result = prepareCaseStep({ step: { action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#date" }, value: "{{booking}}" }, stepIndex: 0, locale: "en-CA", planVariables: { booking: { type: "date", base: "today", format: "MM/dd/yyyy" } } });
  assert.equal(result.prepared, false);
  assert.equal(result.reason, "missingRunDate");
});

test("prepares a static date with a negative offset without a run date", () => {
  const result = prepareCaseStep({ step: { action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#date" }, value: "{{booking}}" }, stepIndex: 0, locale: "en-CA", planVariables: { booking: { type: "date", base: "2024-03-01", offsetDays: -1, format: "MM/dd/yyyy" } } });
  assert.equal(result.prepared, true);
  assert.equal(result.step.value, "02/29/2024");
});

test("reports an out-of-range calculated date before execution", () => {
  const result = prepareCaseStep({ step: { action: "fill", name: "Fill", description: 'Test Step', locator: { css: "#date" }, value: "{{booking}}" }, stepIndex: 0, locale: "en-CA", planVariables: { booking: { type: "date", base: "9999-12-31", offsetDays: 1, format: "MM/dd/yyyy" } } });
  assert.equal(result.prepared, false);
  assert.equal(result.reason, "invalidDateVariable");
});

test("allows a Date variable in a navigation path", () => {
  const date = { type: "date", base: "today", format: "MM/dd/yyyy" };
  const plan = { version: 1, id: "plan", cases: [{ path: "case.json" }], variables: { target: date } };
  const caseFile = { version: 1, id: "case", steps: [{ action: "navigate", name: "Navigate", description: 'Test Step', protocol: "https://", url: "example.test/{{target}}" }] };
  assert.equal(validatePlanBundle(plan, [caseFile]).valid, true);
  assert.equal(validateCase({ ...caseFile, steps: [{ ...caseFile.steps[0], variables: { target: date } }] }).valid, true);
  const result = prepareCaseStep({ step: caseFile.steps[0], stepIndex: 0, locale: 'en-CA', today: '2026-12-01', planVariables: { target: date } });
  assert.equal(result.prepared, true);
  if (result.prepared) assert.equal(result.step.url, 'example.test/12%2F01%2F2026');
});
