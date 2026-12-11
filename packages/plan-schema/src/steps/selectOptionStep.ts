import type { VariableDefinition } from "../variables/types.js";
import type { RoleLocator } from "../locators/roleLocator.js";
import type { LabelLocator } from "../locators/labelLocator.js";
import type { CssLocator } from "../locators/cssLocator.js";
import type { XPathLocator } from "../locators/xpathLocator.js";
import type { ClockTimeWait } from "../waits/clockTimeWait.js";
import type { DelayWait } from "../waits/delayWait.js";
import type { LocatorWait } from "../waits/locatorWait.js";
import type { PageStateWait } from "../waits/pageStateWait.js";

export type SelectOptionStep = {
  action: "selectOption";
  locator: RoleLocator | LabelLocator | CssLocator | XPathLocator;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: (ClockTimeWait | DelayWait | LocatorWait | PageStateWait)[];
  after?: (ClockTimeWait | DelayWait | LocatorWait | PageStateWait)[];
  scrollIntoView?: boolean;
} & (
  | { value: string | { var: string }; label?: never }
  | { label: string | { var: string }; value?: never }
);
