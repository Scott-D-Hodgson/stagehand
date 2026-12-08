import type { VariableDefinition } from "../variables/types.js";
import type { Locator } from "../types/locator.js";
import type { Wait } from "../types/wait.js";

export interface TypeStep {
  action: "type";
  locator: Locator;
  text: string | { var: string };
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
  scrollIntoView?: boolean;
}
