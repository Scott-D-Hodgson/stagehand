import type { VariableDefinition } from "../variables/types.js";
import type { ExpectedValue } from "../types/expectedValue.js";
import type { Locator } from "../types/locator.js";
import type { Wait } from "../types/wait.js";

export interface AssertValueStep {
  action: "assertValue";
  locator: Locator;
  expected: ExpectedValue;
  associatedLabel?: ExpectedValue;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
  soft?: boolean;
}
