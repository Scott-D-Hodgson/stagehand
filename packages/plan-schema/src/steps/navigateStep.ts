import type { VariableDefinition } from "../variables/types.js";
import type { ClockTimeWait } from "../waits/clockTimeWait.js";
import type { DelayWait } from "../waits/delayWait.js";
import type { CssLocatorWait } from "../waits/cssLocatorWait.js";
import type { XPathLocatorWait } from "../waits/xpathLocatorWait.js";
import type { RoleLocatorWait } from "../waits/roleLocatorWait.js";
import type { LabelLocatorWait } from "../waits/labelLocatorWait.js";
import type { PageStateWait } from "../waits/pageStateWait.js";

export interface NavigateStep {
  action: "navigate";
  protocol: "http://" | "https://";
  url: string | { var: string };
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: (ClockTimeWait | DelayWait | CssLocatorWait | XPathLocatorWait | RoleLocatorWait | LabelLocatorWait | PageStateWait)[];
  after?: (ClockTimeWait | DelayWait | CssLocatorWait | XPathLocatorWait | RoleLocatorWait | LabelLocatorWait | PageStateWait)[];
}
