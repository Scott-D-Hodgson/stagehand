/** Waits until a local clock time in the selected time zone. */
export interface ClockTimeWait {
  waitUntil: string;
  timeZone?: "local" | "plan";
  past?: "immediate" | "nextDay";
  description?: string;
}
