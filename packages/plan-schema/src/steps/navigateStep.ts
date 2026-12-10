import type { VariableDefinition } from "../variables/types.js";
import type { DelayWait } from "../waits/delayWait.js";
import type { LocatorWait } from "../waits/locatorWait.js";
import type { PageStateWait } from "../waits/pageStateWait.js";

export interface NavigateStep {
  action: "navigate";
  protocol: "http://" | "https://";
  url: string | { var: string };
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: (DelayWait | LocatorWait | PageStateWait)[];
  after?: (DelayWait | LocatorWait | PageStateWait)[];
}
