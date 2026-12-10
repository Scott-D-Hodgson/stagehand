import type { DelayWait } from "./delayWait.js";
import type { LocatorWait } from "./locatorWait.js";
import type { PageStateWait } from "./pageStateWait.js";

export type Wait = LocatorWait | PageStateWait | DelayWait;
