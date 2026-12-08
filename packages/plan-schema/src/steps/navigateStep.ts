import type { VariableDefinition } from "../variables/types.js";
import type { Wait } from "../types/wait.js";

export interface NavigateStep {
  action: "navigate";
  protocol: "http://" | "https://";
  url: string | { var: string };
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
}
