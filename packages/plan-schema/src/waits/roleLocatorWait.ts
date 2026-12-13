import type { RoleLocator } from "../locators/roleLocator.js";

/** Waits for a matching role locator. */
export interface RoleLocatorWait {
  waitFor: RoleLocator;
  description?: string;
  timeout?: number;
}
