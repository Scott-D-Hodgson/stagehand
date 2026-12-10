import type { VariableDefinition } from "../variables/types.js";
import type { Locator } from "../types/locator.js";
import type { DelayWait } from "../waits/delayWait.js";
import type { LocatorWait } from "../waits/locatorWait.js";
import type { PageStateWait } from "../waits/pageStateWait.js";

export type SelectOptionStep = {
  action: "selectOption";
  locator: Locator;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: (DelayWait | LocatorWait | PageStateWait)[];
  after?: (DelayWait | LocatorWait | PageStateWait)[];
  scrollIntoView?: boolean;
} & (
  | { value: string | { var: string }; label?: never }
  | { label: string | { var: string }; value?: never }
);
