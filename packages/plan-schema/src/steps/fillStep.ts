import type { VariableDefinition } from "../variables/types.js";

export type Locator =
  | { role: string; name?: string }
  | { label: string }
  | { css: string }
  | { xpath: string };

export type Wait =
  | { waitFor: Locator; timeout?: number }
  | { waitForState: "domcontentloaded" | "networkidle"; timeout?: number }
  | { delay: number; timeout?: number };

export interface FillStep {
  action: "fill";
  locator: Locator;
  value: string | { var: string };
  description?: string;
  timeout?: number;
  variables?: Record<string, VariableDefinition>;
  before?: Wait[];
  after?: Wait[];
  scrollIntoView?: boolean;
}
