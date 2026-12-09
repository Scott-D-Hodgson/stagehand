import type { VariableDefinition } from "../variables/types.js";
import type { Locator } from "../types/locator.js";
import type { Wait } from "../types/wait.js";

export type SelectOptionStep = {
  action: "selectOption";
  locator: Locator;
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
  scrollIntoView?: boolean;
} & (
  | { value: string | { var: string }; label?: never }
  | { label: string | { var: string }; value?: never }
);
