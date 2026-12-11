import assert from "node:assert/strict";
import test from "node:test";
import { calculateClockTimeDelay } from "../../dist/execution/clock-time.js";

test("calculates today's time and the selected past-time policy", () => {
  const options = { time: "10:00", localTimeZone: "UTC", now: Date.parse("2026-01-01T09:00:00Z") };
  assert.equal(calculateClockTimeDelay(options), 3_600_000);
  assert.equal(calculateClockTimeDelay({ ...options, now: Date.parse("2026-01-01T11:00:00Z") }), 0);
  assert.equal(calculateClockTimeDelay({ ...options, now: Date.parse("2026-01-01T11:00:00Z"), past: "nextDay" }), 23 * 3_600_000);
});

test("requires a configured Plan zone and calculates in that zone", () => {
  const now = Date.parse("2026-01-01T14:00:00Z");
  assert.throws(() => calculateClockTimeDelay({ time: "10:00", zone: "plan", now }), /configured Plan time zone/);
  assert.equal(calculateClockTimeDelay({ time: "10:00", zone: "plan", planTimeZone: "America/Toronto", now }), 3_600_000);
  assert.throws(() => calculateClockTimeDelay({ time: "25:00", now }), /Clock time/);
  assert.throws(() => calculateClockTimeDelay({ time: "10:00", zone: "plan", planTimeZone: "invalid/zone", now }), RangeError);
});

test("uses compatible handling for skipped and repeated local times", () => {
  assert.equal(calculateClockTimeDelay({ time: "02:30", zone: "plan", planTimeZone: "America/Toronto", now: Date.parse("2026-03-08T06:00:00Z") }), 90 * 60_000);
  assert.equal(calculateClockTimeDelay({ time: "01:30", zone: "plan", planTimeZone: "America/Toronto", now: Date.parse("2026-11-01T04:00:00Z") }), 90 * 60_000);
  assert.equal(calculateClockTimeDelay({ time: "01:30", zone: "plan", planTimeZone: "America/Toronto", now: Date.parse("2026-03-07T07:00:00Z"), past: "nextDay" }), 23.5 * 3_600_000);
});
