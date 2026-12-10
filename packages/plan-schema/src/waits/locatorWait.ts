import type { Locator } from "../types/locator.js";

/** Waits for a locator supported by the v1 contract. */
export interface LocatorWait {
  waitFor: Locator;
  description?: string;
  timeout?: number;
}
