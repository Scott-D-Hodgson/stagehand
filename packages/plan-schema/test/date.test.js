import test from "node:test";
import assert from "node:assert/strict";
import { resolveDateValue } from "../dist/index.js";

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
