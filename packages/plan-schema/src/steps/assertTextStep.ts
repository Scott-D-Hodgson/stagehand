import type { VariableDefinition } from "../variables/types.js";
import type { ExpectedValue } from "../types/expectedValue.js";
import type { Locator } from "../types/locator.js";
import type { Wait } from "../types/wait.js";

export interface AssertTextStep {
  action: "assertText";
  locator: Locator;
  expected: ExpectedValue;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
  soft?: boolean;
}
