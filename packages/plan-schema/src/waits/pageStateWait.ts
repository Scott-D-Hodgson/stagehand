/** Waits for a supported page lifecycle state. */
export interface PageStateWait {
  waitForState: "domcontentloaded" | "networkidle";
  description?: string;
  timeout?: number;
}
