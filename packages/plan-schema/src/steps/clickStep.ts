import type { VariableDefinition } from "../variables/types.js";
import type { Locator } from "../types/locator.js";
import type { Wait } from "../waits/wait.js";

export interface ClickStep {
  action: "click";
  locator: Locator;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
  scrollIntoView?: boolean;
}
