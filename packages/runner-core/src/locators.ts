import { errors, selectors, type Locator, type Page } from "playwright";
import type { Locator as AuthoredLocator } from "@stagehand/plan-schema";
import { LOCATOR_RETRY_DELAY, MAX_LOCATOR_ATTEMPTS } from "./defaults.js";

export type LocatorDefinition = AuthoredLocator;

let selectorRegistration: Promise<void> | undefined;

/*
Registers the selector that compares actual rendered innerText.
---
Inputs: The process-wide Playwright selector registry.
---
Output: A shared registration promise completed before pages are created.
*/
export async function registerInnerTextSelector(): Promise<void> {
  selectorRegistration ??= selectors.register("stagehandinner", () => {
    const normalize = (value: string) => value.replace(/\s+/gu, " ").trim();
    const queryAll = (root: ParentNode, selector: string): Element[] => {
      const expected = normalize(JSON.parse(selector) as string);
      const matches: Element[] = [];
      const visit = (node: ParentNode): void => {
        for (const element of node.querySelectorAll("*")) {
          if (typeof (element as HTMLElement).innerText === "string" && normalize((element as HTMLElement).innerText) === expected) matches.push(element);
          if (element.shadowRoot) visit(element.shadowRoot);
        }
      };
      visit(root);
      return matches;
    };
    return { query: (root: ParentNode, selector: string) => queryAll(root, selector)[0] ?? null, queryAll };
  }, { contentScript: true });
  await selectorRegistration;
}

export interface LocatorResolutionOptions {
  timeout?: number;
}

export class LocatorResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LocatorResolutionError";
  }
}

/*
Builds a Playwright locator from one Stagehand locator.
---
Inputs: Page and locator definition.
---
Output: A Playwright locator.
*/
export function createLocator(page: Page, definition: LocatorDefinition): Locator {
  if ("role" in definition) {
    if (definition.name === undefined) {
      return page.getByRole(definition.role as Parameters<Page["getByRole"]>[0]);
    }
    return page.getByRole(definition.role as Parameters<Page["getByRole"]>[0], {
      name: definition.name,
      exact: true,
    });
  }
  if ("label" in definition) {
    return page.getByLabel(definition.label, { exact: true });
  }
  if ("css" in definition) {
    const locator = page.locator(definition.css);
    return definition.innerText === undefined ? locator : locator.and(page.locator(`stagehandinner=${JSON.stringify(definition.innerText)}`));
  }
  const locator = page.locator(`xpath=${definition.xpath}`);
  return definition.innerText === undefined ? locator : locator.and(page.locator(`stagehandinner=${JSON.stringify(definition.innerText)}`));
}

/*
Calculates locator attempts that fit a timeout.
---
Inputs: Timeout in milliseconds.
---
Output: Number of attempts.
*/
function getAttemptCount(timeout: number): number {
  let attempts = MAX_LOCATOR_ATTEMPTS;
  while (attempts > 1 && attempts + (attempts - 1) * LOCATOR_RETRY_DELAY > timeout) {
    attempts -= 1;
  }
  return attempts;
}

/*
Waits for exactly one matching element.
---
Inputs: Page, locator definition, and timeout.
---
Output: A unique Playwright locator or error.
*/
export async function resolveUniqueLocator(
  page: Page,
  definition: LocatorDefinition,
  timeout: number,
): Promise<Locator> {
  const locator = createLocator(page, definition);
  const attemptCount = getAttemptCount(timeout);
  const deadline = performance.now() + timeout;
  for (let attempt = 0; attempt < attemptCount; attempt += 1) {
    const attemptsRemaining = attemptCount - attempt;
    const gapsRemaining = attemptsRemaining - 1;
    const remaining = Math.max(0, deadline - performance.now());
    if (remaining <= 0) {
      break;
    }
    const waitBudget = Math.max(
      1,
      Math.floor((remaining - gapsRemaining * LOCATOR_RETRY_DELAY) / attemptsRemaining),
    );
    try {
      await locator.waitFor({ state: "attached", timeout: waitBudget });
    } catch (error) {
      if (error instanceof Error && error.message.includes("strict mode violation")) {
        const matchCount = await locator.count();
        if (matchCount > 1) {
          throw new LocatorResolutionError(
            `Locator matched ${matchCount} elements; exactly one match is required.`,
          );
        }
        if (matchCount === 1) {
          return locator;
        }
        if (attempt === attemptCount - 1 || deadline - performance.now() <= LOCATOR_RETRY_DELAY) {
          break;
        }
        await page.waitForTimeout(LOCATOR_RETRY_DELAY);
        continue;
      }
      if (!(error instanceof errors.TimeoutError)) {
        throw error;
      }
      if (attempt === attemptCount - 1 || deadline - performance.now() <= LOCATOR_RETRY_DELAY) {
        break;
      }
      await page.waitForTimeout(LOCATOR_RETRY_DELAY);
      continue;
    }
    const matchCount = await locator.count();
    if (matchCount > 1) {
      throw new LocatorResolutionError(
        `Locator matched ${matchCount} elements; exactly one match is required.`,
      );
    }
    if (matchCount === 1) {
      return locator;
    }
    if (attempt < attemptCount - 1 && deadline - performance.now() > LOCATOR_RETRY_DELAY) {
      await page.waitForTimeout(LOCATOR_RETRY_DELAY);
    }
  }
  throw new LocatorResolutionError(
    `Locator did not match an element within ${timeout} milliseconds after ${attemptCount} attempt${attemptCount === 1 ? "" : "s"}.`,
  );
}
