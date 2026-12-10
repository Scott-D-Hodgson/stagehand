/** Waits for a supported page lifecycle state. */
export interface PageStateWait {
  waitForState: "domcontentloaded" | "networkidle";
  timeout?: number;
}
