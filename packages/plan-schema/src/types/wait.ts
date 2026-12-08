import type { Locator } from "./locator.js";

export type Wait =
  | { waitFor: Locator; timeout?: number }
  | { waitForState: "domcontentloaded" | "networkidle"; timeout?: number }
  | { delay: number; timeout?: number };
