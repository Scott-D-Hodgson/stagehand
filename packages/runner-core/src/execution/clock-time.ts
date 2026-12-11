export interface ClockTimeOptions {
  time: string;
  zone?: "local" | "plan";
  planTimeZone?: string;
  past?: "immediate" | "nextDay";
  now?: number;
  localTimeZone?: string;
}

interface PlainDate {
  add(duration: { days: number }): PlainDate;
  toPlainDateTime(time: { hour: number; minute: number; second: number }): PlainDateTime;
}

interface PlainDateTime {
  toZonedDateTime(zone: string, options: { disambiguation: "compatible" }): { epochMilliseconds: number };
}

interface TemporalApi {
  Instant: { fromEpochMilliseconds(value: number): { toZonedDateTimeISO(zone: string): { toPlainDate(): PlainDate } } };
}

export class ClockTimeConfigurationError extends Error {
  constructor() {
    super("A configured Plan time zone is required for a Plan-time wait.");
    this.name = "ClockTimeConfigurationError";
  }
}

/*
Calculates the delay until a local clock time using the selected time zone.
---
Inputs: Clock time, zone choice, past-time policy, and optional clock overrides.
---
Output: A non-negative delay in milliseconds; invalid configuration throws.
*/
export function calculateClockTimeDelay(options: ClockTimeOptions): number {
  const match = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.exec(options.time);
  if (match === null) {
    throw new RangeError("Clock time must use 24-hour HH:mm or HH:mm:ss format.");
  }
  const zoneChoice = options.zone ?? "local";
  if (zoneChoice !== "local" && zoneChoice !== "plan") {
    throw new RangeError("Clock time zone must be local or plan.");
  }
  const past = options.past ?? "immediate";
  if (past !== "immediate" && past !== "nextDay") {
    throw new RangeError("Clock time past policy must be immediate or nextDay.");
  }
  const zone = zoneChoice === "plan" ? options.planTimeZone : options.localTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone === undefined || zone.trim() === "") {
    if (zoneChoice === "plan") {
      throw new ClockTimeConfigurationError();
    }
    throw new Error("The machine's local time zone could not be determined.");
  }
  const now = options.now ?? Date.now();
  if (!Number.isSafeInteger(now)) {
    throw new RangeError("Current time must be an integer timestamp.");
  }
  const temporal = (globalThis as unknown as { Temporal?: TemporalApi }).Temporal;
  if (temporal === undefined) {
    throw new Error("Clock-time waits require Temporal support in the Node.js runtime.");
  }
  const parts = options.time.split(":").map(Number);
  const clock = { hour: parts[0]!, minute: parts[1]!, second: parts[2] ?? 0 };
  const date = temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(zone).toPlainDate();
  const target = date.toPlainDateTime(clock).toZonedDateTime(zone, { disambiguation: "compatible" }).epochMilliseconds;
  if (target >= now) {
    return target - now;
  }
  if (past === "immediate") {
    return 0;
  }
  return date.add({ days: 1 }).toPlainDateTime(clock).toZonedDateTime(zone, { disambiguation: "compatible" }).epochMilliseconds - now;
}
