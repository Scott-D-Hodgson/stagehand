import type { LabelLocator } from "../locators/labelLocator.js";

/** Waits for a matching label locator. */
export interface LabelLocatorWait {
  waitFor: LabelLocator;
  description?: string;
  timeout?: number;
}
