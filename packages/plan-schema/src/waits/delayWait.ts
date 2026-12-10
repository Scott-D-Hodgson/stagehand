/** An asynchronous delay; the optional timeout is retained by the v1 contract. */
export interface DelayWait {
  delay: number;
  description?: string;
  timeout?: number;
}
