export type Locator =
  | { role: string; name?: string }
  | { label: string }
  | { css: string }
  | { xpath: string };
