import type { CssLocator } from "../locators/cssLocator.js";

/** Waits for a matching css locator. */
export interface CssLocatorWait {
  waitFor: CssLocator;
  description?: string;
  timeout?: number;
}
