export interface CasePanelState {
  steps: boolean;
  accessibility: boolean;
  notifications: boolean;
  browser: boolean;
  overrides: boolean;
}

/*
Creates the default presentation for a Case's accordion sections.
---
Inputs: None.
---
Output: A new independent set of closed sections.
*/
export function createCasePanelState(): CasePanelState {
  return { steps: false, accessibility: false, notifications: false, browser: false, overrides: false };
}
