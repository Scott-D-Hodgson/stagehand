export interface ExpectedValue {
  default: string | { var: string };
  locales?: Record<string, string | { var: string }>;
}
