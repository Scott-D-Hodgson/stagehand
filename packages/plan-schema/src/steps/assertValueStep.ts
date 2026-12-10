import type { VariableDefinition } from "../variables/types.js";
import type { ExpectedValue } from "../types/expectedValue.js";
import type { Locator } from "../types/locator.js";
import type { DelayWait } from "../waits/delayWait.js";
import type { LocatorWait } from "../waits/locatorWait.js";
import type { PageStateWait } from "../waits/pageStateWait.js";

export interface AssertValueStep {
  action: "assertValue";
  locator: Locator;
  expected: ExpectedValue;
  associatedLabel?: ExpectedValue;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: (DelayWait | LocatorWait | PageStateWait)[];
  after?: (DelayWait | LocatorWait | PageStateWait)[];
  soft?: boolean;
}
