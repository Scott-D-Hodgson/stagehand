import type { XPathLocator } from "../locators/xpathLocator.js";

/** Waits for a matching xpath locator. */
export interface XPathLocatorWait {
  waitFor: XPathLocator;
  description?: string;
  timeout?: number;
}
