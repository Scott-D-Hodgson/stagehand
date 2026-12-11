import type { RoleLocator } from "../locators/roleLocator.js";
import type { LabelLocator } from "../locators/labelLocator.js";
import type { CssLocator } from "../locators/cssLocator.js";
import type { XPathLocator } from "../locators/xpathLocator.js";

/** Waits for a locator supported by the v1 contract. */
export interface LocatorWait {
  waitFor: RoleLocator | LabelLocator | CssLocator | XPathLocator;
  description?: string;
  timeout?: number;
}
