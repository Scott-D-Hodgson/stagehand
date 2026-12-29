import assert from 'node:assert/strict';
import test from 'node:test';
import { zipSync, strFromU8, strToU8, unzipSync } from 'fflate';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { validateCase } from '@stagehand/plan-schema';

/*
Opens the Plan's Case section when a test needs its cards.
---
Inputs: A browser page on the Plan route.
---
Output: A visible Case section without changing an already open section.
*/
async function openPlanCases(page) {
  const cases = page.getByRole('button', { name: 'Cases', exact: true });
  if (await cases.getAttribute('aria-expanded') === 'false') {
    await cases.click();
  }
}

/*
Opens a feature section on the Plan without closing an open section.
---
Inputs: A browser page and the Plan section identifier.
---
Output: The requested Plan section is open.
*/
async function openPlanSection(page, section) {
  const panel = page.locator(`#plan-${section}-card`);
  if (await panel.getAttribute('aria-expanded') === 'false') {
    await panel.click();
  }
}

/*
Opens the current Case's Steps section when a test needs its cards.
---
Inputs: A browser page navigating to a Case.
---
Output: The Case's Steps section is open.
*/
async function openCaseSteps(page) {
  await page.waitForURL(/\/plan\/card\/\d+$/);
  const panel = page.locator('[id^="case-steps-card-"]').first();
  if (await panel.getAttribute('aria-expanded') === 'false') {
    await panel.evaluate((element) => element.click());
  }
}

/*
Opens a Step accordion section only when it is closed.
---
Inputs: The section's button locator.
---
Output: An expanded section without changing remembered open state.
*/
async function openStepPanel(button) {
  if (await button.getAttribute('aria-expanded') === 'false') {
    await button.evaluate((element) => element.click());
  }
}

/*
Reads Step accordion titles without their decorative count badges.
---
Inputs: A locator for the Step details section.
---
Output: The visible section titles in order.
*/
async function readStepHeadings(section) {
  return section.locator('h2 button').evaluateAll((buttons) => buttons.map((button) => {
    const label = button.cloneNode(true);
    label.querySelectorAll('[aria-hidden="true"]').forEach((item) => item.remove());
    return label.textContent.trim();
  }));
}

test('creates and edits a required Step name on its card and page', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'case.json' }] };
  const caseFile = { version: 1, id: 'example', steps: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'name.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Add Navigate', exact: true }).click();
  await page.locator('#navigate-step-name').fill('');
  await page.locator('#navigate-step-name').blur();
  await page.getByText('Enter a step name.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#navigate-step-name').fill('Open booking');
  await page.locator('#navigate-description').fill('Open the booking page');
  await page.locator('#navigate-url').fill('example.test');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: '1. Open booking', exact: true }).click();
  assert.equal(await page.locator('#step-name').inputValue(), 'Open booking');
  await page.locator('#step-name').fill('Open reservations');
  await page.getByRole('button', { name: 'Apply step details', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Open reservations', exact: true }).waitFor();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('link', { name: '1. Open reservations', exact: true }).waitFor();
});

test('saves assertion locale changes without applying other Step edits', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ locale: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'case.json' }] };
  const steps = [['assertText', 'Assert text'], ['assertHtml', 'Assert HTML'], ['assertValue', 'Assert value']].map(([action, name]) => ({ action, name, description: 'Original description', locator: { role: 'textbox' }, expected: { default: 'Default' }, ...(action === 'assertValue' ? { associatedLabel: { default: 'Label' } } : {}) }));
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'locales.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  for (const [index, title, prefix] of [[0, 'Assert text', 'assert-text'], [1, 'Assert HTML', 'assert-html'], [2, 'Assert value', 'assert-value']]) {
    await openCaseSteps(page);
    await page.getByRole('link', { name: `${index + 1}. ${title}`, exact: true }).click();
    await page.waitForURL(`**/plan/card/0/step/${index}`);
    const localeHeading = page.getByRole('button', { name: 'Locales', exact: true });
    assert.equal(await localeHeading.locator('.badge').textContent(), '0');
    assert.equal(await page.locator(`#${prefix}-locales-count`).textContent(), 'No additional locales');
    await openStepPanel(localeHeading);
    const locales = page.locator(`#${prefix}-locales section[aria-label="Locale overrides"]`);
    assert.equal(await locales.getByRole('heading', { name: 'Locales', exact: true }).count(), 0);
    assert.equal(await locales.locator('p.visually-hidden').textContent(), 'No additional locales have been defined for this step.');
    assert.equal(await locales.getByRole('button', { name: 'Add', exact: true }).isEnabled(), true);
    assert.equal(await locales.getByText('Apply the associated label before editing its locales.').count(), 0);
    await locales.getByRole('button', { name: 'Add', exact: true }).click();
    await page.locator('#locale-override-locale').selectOption('fr-CA');
    await page.locator('#locale-override-value').fill('Bonjour');
    await page.locator('#locale-override-heading').locator('xpath=ancestor::form').getByRole('button', { name: 'Save', exact: true }).click();
    await locales.getByText(/fr-CA:\s*Bonjour/).waitFor();
    assert.equal(await localeHeading.locator('.badge').textContent(), '1');
    assert.equal(await page.locator(`#${prefix}-locales-count`).textContent(), '1 additional locale');
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.waitForURL('**/plan/card/0');
    await openCaseSteps(page);
    await page.getByRole('link', { name: `${index + 1}. ${title}`, exact: true }).click();
    await openStepPanel(page.getByRole('button', { name: 'Locales', exact: true }));
    await locales.getByText(/fr-CA:\s*Bonjour/).waitFor();
    await page.locator('#step-description').fill('Unapplied description');
    await locales.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.locator('#locale-override-locale').selectOption('de-DE');
    await page.locator('#locale-override-value').fill('Guten Tag');
    await page.locator('#locale-override-heading').locator('xpath=ancestor::form').getByRole('button', { name: 'Save', exact: true }).click();
    await locales.getByText(/de-DE:\s*Guten Tag/).waitFor();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.getByText('Leave this page without applying your changes?').waitFor();
    await page.getByRole('button', { name: 'Discard local edits', exact: true }).click();
    await page.waitForURL('**/plan/card/0');
    await openCaseSteps(page);
    await page.getByRole('link', { name: `${index + 1}. ${title}`, exact: true }).click();
    await openStepPanel(page.getByRole('button', { name: 'Locales', exact: true }));
    assert.equal(await page.locator('#step-description').inputValue(), 'Original description');
    await locales.getByText(/de-DE:\s*Guten Tag/).waitFor();
    assert.equal(await locales.getByText(/fr-CA/).count(), 0);
    await locales.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class, "modal-content")]').getByRole('button', { name: 'Remove', exact: true }).click();
    await locales.locator('p.visually-hidden').waitFor({ state: 'attached' });
    assert.equal(await locales.locator('p.visually-hidden').count(), 1);
    assert.equal(await localeHeading.locator('.badge').textContent(), '0');
    if (prefix === 'assert-value') {
      await openStepPanel(page.getByRole('button', { name: 'Associated label', exact: true }));
      const labels = page.locator('#assert-value-associated-label section[aria-label="Locale overrides"]');
      assert.equal(await labels.getByRole('heading', { name: 'Locales', exact: true }).count(), 1);
      assert.equal(await labels.evaluate((section) => section.classList.contains('mt-3')), true);
      assert.equal(await page.locator('#assert-value-associated-label').evaluate((section) => {
        const apply = Array.from(section.querySelectorAll('button')).find((button) => button.textContent?.trim() === 'Apply');
        const locales = section.querySelector('section[aria-label="Locale overrides"]');
        return apply !== undefined && locales !== null && Boolean(apply.compareDocumentPosition(locales) & Node.DOCUMENT_POSITION_FOLLOWING);
      }), true);
      await labels.getByRole('button', { name: 'Add', exact: true }).click();
      await page.locator('#locale-override-locale').selectOption('fr-CA');
      await page.locator('#locale-override-value').fill('Nom');
      await page.locator('#locale-override-heading').locator('xpath=ancestor::form').getByRole('button', { name: 'Save', exact: true }).click();
      await labels.getByText(/fr-CA:\s*Nom/).waitFor();
      await page.getByRole('link', { name: 'Return', exact: true }).click();
      await page.waitForURL('**/plan/card/0');
      await openCaseSteps(page);
      await page.getByRole('link', { name: `${index + 1}. ${title}`, exact: true }).click();
      await openStepPanel(page.getByRole('button', { name: 'Associated label', exact: true }));
      await labels.getByText(/fr-CA:\s*Nom/).waitFor();
      await labels.getByRole('button', { name: 'Remove', exact: true }).click();
      await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class, "modal-content")]').getByRole('button', { name: 'Remove', exact: true }).click();
      await labels.locator('p.visually-hidden').waitFor({ state: 'attached' });
      assert.equal(await labels.locator('p.visually-hidden').count(), 1);
      const enabled = page.locator(`#assert-value-associated-label-enabled-${index}`);
      await enabled.uncheck();
      await page.locator('#assert-value-associated-label').getByRole('button', { name: 'Apply', exact: true }).click();
      await enabled.check();
      await page.locator(`#assert-value-associated-label-${index}`).fill('Label');
      assert.equal(await labels.getByRole('button', { name: 'Add', exact: true }).isDisabled(), true);
      await page.locator('#assert-value-associated-label').getByRole('button', { name: 'Apply', exact: true }).click();
      assert.equal(await labels.getByRole('button', { name: 'Add', exact: true }).isEnabled(), true);
    }
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.waitForURL('**/plan/card/0');
  }
});

test('remembers Plan sections until replacement and warns before leaving dirty forms', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ sharedSteps: true, variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'sections', defaults: { locale: 'en-CA' }, cases: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)) });
  const upload = { name: 'sections.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) };
  await page.locator('input[type="file"]').first().setInputFiles(upload);
  await page.waitForURL('**/plan');
  const cases = page.locator('#plan-cases-card');
  const shared = page.locator('#plan-sharedSteps-card');
  const variables = page.locator('#plan-variables-card');
  for (const panel of [cases, shared, variables]) assert.equal(await panel.getAttribute('aria-expanded'), 'false');
  assert.equal(await cases.locator('.badge').textContent(), '0');
  assert.equal(await page.locator('#plan-cases-count').textContent(), 'No cases');
  assert.equal(await shared.locator('.badge').textContent(), '0');
  assert.equal(await variables.locator('.badge').textContent(), '0');
  assert.equal(await page.locator('#plan-sharedSteps-count').textContent(), 'No shared step groups');
  assert.equal(await page.locator('#plan-variables-count').textContent(), 'No variables');
  await cases.click();
  await shared.click();
  await variables.click();
  for (const message of ['No cases have been defined for this plan.', 'No shared step groups have been defined for this plan.', 'No variables have been defined for this plan.']) {
    assert.equal(await page.locator('p.visually-hidden').filter({ hasText: message }).count(), 1);
  }
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), true);
  await page.locator('#plan-name').fill('Unapplied name');
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), false);
  await page.locator('#plan-name').fill('');
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), true);
  const planWithCase = { ...plan, id: 'sections-populated', cases: [{ path: 'cases/example.json' }] };
  const caseFile = { version: 1, id: 'example', steps: [] };
  const populatedArchive = zipSync({ 'plan.json': strToU8(JSON.stringify(planWithCase)), 'cases/example.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'populated.zip', mimeType: 'application/zip', buffer: Buffer.from(populatedArchive) });
  await page.getByText('Discard the current plan and import the selected bundle?').waitFor();
  await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class,"modal-content")]').locator('button').last().evaluate((element) => element.click());
  await page.getByRole('heading', { name: 'sections-populated', exact: true }).waitFor();
  assert.equal(await cases.locator('.badge').textContent(), '1');
  assert.equal(await page.locator('#plan-cases-count').textContent(), '1 case');
  await page.waitForFunction(() => ['plan-cases-card', 'plan-sharedSteps-card', 'plan-variables-card'].every((id) => document.getElementById(id)?.getAttribute('aria-expanded') === 'false'));
  await page.locator('#plan-cases-accordion a[href="/plan/card/0"]').waitFor({ state: 'attached' });
  for (const panel of [cases, shared, variables]) assert.equal(await panel.getAttribute('aria-expanded'), 'false');
  await cases.evaluate((element) => element.click());
  assert.equal(await cases.getAttribute('aria-expanded'), 'true', 'Cases should open after its button is clicked');
  await shared.evaluate((element) => element.click());
  assert.equal(await cases.getAttribute('aria-expanded'), 'true', 'Cases should remain open after Shared Steps is opened');
  assert.equal(await shared.getAttribute('aria-expanded'), 'true', 'Shared Steps should open after its button is clicked');
  await variables.evaluate((element) => element.click());
  assert.equal(await cases.getAttribute('aria-expanded'), 'true', 'Cases should remain open after Variables is opened');
  assert.equal(await shared.getAttribute('aria-expanded'), 'true', 'Shared Steps should remain open after Variables is opened');
  assert.equal(await variables.getAttribute('aria-expanded'), 'true', 'Variables should open after its button is clicked');
  const importedCase = page.getByRole('link', { name: '1. example', exact: true });
  try {
    await importedCase.waitFor({ timeout: 5000 });
  } catch (error) {
    throw new Error(`Imported Case card was not displayed. Plan heading: ${await page.locator('#plan-details-heading').innerText()}; Cases section: ${await page.locator('#plan-cases-accordion').innerText()}; URL: ${page.url()}`, { cause: error });
  }
  await importedCase.evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  for (const panel of [cases, shared, variables]) assert.equal(await panel.getAttribute('aria-expanded'), 'true');
  await page.locator('input[type="file"]').first().setInputFiles(upload);
  await page.getByText('Discard the current plan and import the selected bundle?').waitFor();
  await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class,"modal-content")]').locator('button').last().evaluate((element) => element.click());
  await page.waitForFunction(() => ['plan-cases-card', 'plan-sharedSteps-card', 'plan-variables-card'].every((id) => document.getElementById(id)?.getAttribute('aria-expanded') === 'false'));
  for (const panel of [cases, shared, variables]) assert.equal(await panel.getAttribute('aria-expanded'), 'false');
  await cases.evaluate((element) => element.click());
  assert.equal(await page.locator('p.visually-hidden').filter({ hasText: 'No cases have been defined for this plan.' }).count(), 1);
  await page.getByRole('button', { name: 'New', exact: true }).evaluate((element) => element.click());
  await page.locator('#new-plan-id').fill('replacement');
  await page.locator('#new-plan-id').locator('xpath=ancestor::form').locator('button[type="submit"]').evaluate((element) => element.click());
  await page.getByText('Discard the current plan and create a new one?').waitFor();
  await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class,"modal-content")]').locator('button').last().evaluate((element) => element.click());
  await page.getByRole('heading', { name: 'replacement', exact: true }).waitFor();
  await page.waitForFunction(() => document.getElementById('plan-cases-card')?.getAttribute('aria-expanded') === 'false');
  assert.equal(await cases.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(errors, []);
});

test('creates Case metadata and remembers each Case accordion until plan replacement', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ browser: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'case-review', defaults: { locale: 'en-CA' }, cases: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'case-review.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await openPlanCases(page);
  await page.locator('#plan-cases-accordion').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  const dialog = page.locator('#add-case-heading').locator('xpath=ancestor::form');
  const save = dialog.locator('button[type="submit"]');
  await page.locator('#case-name').fill('Sign in');
  await page.locator('#case-create-description').focus();
  await page.locator('#case-create-description').blur();
  assert.equal(await page.locator('#case-create-description-error').isVisible(), true);
  assert.equal(await save.isDisabled(), true);
  await page.locator('#case-create-description').fill('Sign in to the application');
  await save.evaluate((element) => element.click());
  const caseLink = page.getByRole('link', { name: '1. Sign in', exact: true });
  await caseLink.waitFor();
  await caseLink.evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  assert.equal(await page.locator('#case-name-0').inputValue(), 'Sign in');
  assert.equal(await page.locator('#case-description-0').inputValue(), 'Sign in to the application');
  const steps = page.locator('#case-steps-card-0');
  const browserPanel = page.locator('#case-browser-card-0');
  assert.equal(await steps.getAttribute('aria-expanded'), 'false');
  assert.equal(await steps.locator('.badge').textContent(), '0');
  assert.equal(await page.locator('#case-steps-count-0').textContent(), 'No steps');
  assert.equal(await browserPanel.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), true);
  await page.locator('#case-description-0').fill('Pending description');
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), false);
  await page.locator('#case-description-0').fill('Sign in to the application');
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), true);
  await steps.evaluate((element) => element.click());
  assert.equal(await page.locator('#case-steps-accordion-0 p.visually-hidden').filter({ hasText: 'No steps have been defined for this case.' }).count(), 1);
  await browserPanel.evaluate((element) => element.click());
  await page.locator('#case-browser-override-0').check();
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), false);
  await page.locator('#case-browser-override-0').uncheck();
  assert.equal(await page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))), true);
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  await caseLink.evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  assert.equal(await steps.getAttribute('aria-expanded'), 'true');
  assert.equal(await browserPanel.getAttribute('aria-expanded'), 'true');
  const replacementPlan = { ...plan, cases: [{ path: 'cases/sign-in.json' }] };
  const replacementCase = { version: 1, id: 'sign-in', name: 'Replacement Case', description: 'Replacement', steps: [] };
  const replacement = zipSync({ 'plan.json': strToU8(JSON.stringify(replacementPlan)), 'cases/sign-in.json': strToU8(JSON.stringify(replacementCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'replacement.zip', mimeType: 'application/zip', buffer: Buffer.from(replacement) });
  await page.getByText('Discard the current plan and import the selected bundle?').waitFor();
  await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class,"modal-content")]').locator('button').last().evaluate((element) => element.click());
  await page.getByRole('heading', { name: '1. Replacement Case', exact: true }).waitFor();
  assert.equal(await steps.getAttribute('aria-expanded'), 'false');
  assert.equal(await browserPanel.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(errors, []);
});

test('applies Plan and Case metadata and retains it in recovery and ZIP export', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'plan-id', defaults: { locale: 'en-CA' }, cases: [{ path: 'case.json' }] };
  const caseFile = { version: 1, id: 'case-id', steps: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'names.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.equal(await page.getByRole('button', { name: 'Cases', exact: true }).getAttribute('aria-expanded'), 'false');
  await openPlanCases(page);
  await page.getByRole('button', { name: 'Features', exact: true }).click();
  await page.locator('#feature-locale').check();
  await page.locator('#feature-browser').check();
  await page.locator('#features-heading').locator('..').locator('button').click();
  await page.locator('#plan-name').fill('Readable plan');
  await page.locator('#plan-description').fill('Plan context\n<script>plain text</script>');
  await page.locator('#plan-locale').selectOption('fr-CA');
  await page.getByRole('button', { name: 'Browser', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Cases', exact: true }).getAttribute('aria-expanded'), 'true');
  assert.equal(await page.getByRole('button', { name: 'Browser', exact: true }).getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#plan-name').inputValue(), 'Readable plan');
  assert.equal(await page.locator('#plan-description').inputValue(), 'Plan context\n<script>plain text</script>');
  assert.equal(await page.locator('#plan-locale').inputValue(), 'fr-CA');
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. case-id', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('#plan-name').locator('..').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('heading', { name: 'Readable plan', exact: true }).waitFor();
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. case-id', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.locator('#case-name-0').fill('Readable case');
  await page.locator('#case-description-0').fill('Case context\nSecond line');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#case-name-0').inputValue(), 'Readable case');
  assert.equal(await page.locator('#case-description-0').inputValue(), 'Case context\nSecond line');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('heading', { name: '1. Readable case', exact: true }).waitFor();
  await page.locator('.btn-toolbar').getByRole('button', { name: 'View', exact: true }).click();
  assert.equal(await page.locator('#case-view-default-panel-0 dd').filter({ hasText: 'Case context' }).textContent(), 'Case context\nSecond line');
  await page.locator('.btn-toolbar').getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.equal(JSON.parse(strFromU8(exported['plan.json'])).name, 'Readable plan');
  assert.equal(JSON.parse(strFromU8(exported['plan.json'])).description, 'Plan context\n<script>plain text</script>');
  assert.equal(JSON.parse(strFromU8(exported['plan.json'])).defaults.locale, 'fr-CA');
  assert.equal(JSON.parse(strFromU8(exported['case.json'])).name, 'Readable case');
  assert.equal(JSON.parse(strFromU8(exported['case.json'])).description, 'Case context\nSecond line');
  await page.getByText('Saved locally.', { exact: true }).waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('heading', { name: '1. Readable case', exact: true }).waitFor();
  assert.equal(await page.locator('#case-name-0').inputValue(), 'Readable case');
  assert.equal(await page.locator('#case-description-0').inputValue(), 'Case context\nSecond line');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByRole('heading', { name: 'Readable plan', exact: true }).waitFor();
  assert.equal(await page.locator('#plan-name').inputValue(), 'Readable plan');
  assert.equal(await page.locator('#plan-description').inputValue(), 'Plan context\n<script>plain text</script>');
  await page.locator('.btn-toolbar').getByRole('button', { name: 'View', exact: true }).click();
  assert.equal(await page.locator('#plan-default-panel dd').filter({ hasText: 'Plan context' }).textContent(), 'Plan context\n<script>plain text</script>');
  assert.equal(await page.locator('#plan-default-panel script').count(), 0);
  await page.locator('.btn-toolbar').getByRole('button', { name: 'Edit', exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'names-export.zip', mimeType: 'application/zip', buffer: Buffer.concat(chunks) });
  await page.getByText('Discard the current plan and import the selected bundle?').waitFor();
  await page.getByRole('button', { name: 'Import', exact: true }).last().click();
  await page.getByRole('heading', { name: 'Readable plan', exact: true }).waitFor();
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. Readable case', exact: true }).waitFor();
  await page.locator('#plan-description').fill('   ');
  await page.locator('#plan-description').blur();
  await page.getByText('Enter a description.', { exact: true }).waitFor();
  assert.equal(await page.locator('#plan-name').locator('..').getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#plan-name').fill('   ');
  await page.locator('#plan-name').blur();
  await page.getByText('Enter a plan name.', { exact: true }).waitFor();
  assert.equal(await page.locator('#plan-name').locator('..').getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#plan-name').fill('Readable plan');
  await page.locator('#plan-description').fill('Plan context\n<script>plain text</script>');
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. Readable case', exact: true }).click();
  await page.locator('#case-description-0').fill('   ');
  await page.locator('#case-description-0').blur();
  await page.getByText('Enter a description.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#case-name-0').fill('   ');
  await page.locator('#case-name-0').blur();
  await page.getByText('Enter a case name.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  assert.deepEqual(errors, []);
});

test('authors Case notifications with validation and preserves them in export and recovery', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ notifications: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'cases/example.json' }] };
  const testCase = { version: 1, id: 'example', settings: { retryCount: 2 }, steps: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Steps', exact: true }).getAttribute('aria-expanded'), 'true');
  assert.equal(await page.getByRole('button', { name: 'Notifications', exact: true }).getAttribute('aria-expanded'), 'true');
  await page.getByLabel('Enable IFTTT notifications').check();
  const event = page.getByLabel('Event name');
  const keyEnv = page.getByLabel('Webhook key environment variable name');
  await event.fill('bad/event');
  await event.blur();
  await keyEnv.fill('BAD-NAME');
  await keyEnv.blur();
  assert.equal(await page.getByText('Use letters, numbers, underscores, or hyphens.').isVisible(), true);
  assert.equal(await page.locator('#case-notifications-panel-0').getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await event.fill('case_attempt');
  await keyEnv.fill('IFTTT_KEY');
  await page.getByRole('button', { name: 'Features', exact: true }).click();
  await page.locator('#feature-notifications').uncheck();
  await page.locator('#features-heading').locator('..').locator('button').click();
  assert.equal(await event.inputValue(), 'case_attempt');
  await page.getByRole('button', { name: 'Features', exact: true }).click();
  await page.locator('#feature-notifications').check();
  await page.locator('#features-heading').locator('..').locator('button').click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('#case-notifications-panel-0').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.settings, { retryCount: 2, notifications: { ifttt: { event: 'case_attempt', keyEnv: 'IFTTT_KEY' } } });
  let saved;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    saved = await page.evaluate(async () => {
      const request = indexedDB.open('stagehand-editor-recovery');
      const database = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const read = database.transaction('drafts').objectStore('drafts').get('active-plan');
      const record = await new Promise((resolve, reject) => { read.onsuccess = () => resolve(read.result); read.onerror = () => reject(read.error); });
      database.close();
      return record?.draft?.cases?.['cases/example.json'];
    });
    if (saved?.settings?.notifications?.ifttt?.event === 'case_attempt') { break; }
    await page.waitForTimeout(100);
  }
  assert.deepEqual(saved?.settings, exportedCase.settings);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  assert.equal(await page.getByLabel('Event name').inputValue(), 'case_attempt');
  assert.equal(await page.getByLabel('Webhook key environment variable name').inputValue(), 'IFTTT_KEY');
  await page.getByRole('button', { name: 'View', exact: true }).click();
  assert.equal(await page.getByText('case_attempt', { exact: true }).isVisible(), true);
  assert.equal(await page.getByText('IFTTT_KEY', { exact: true }).isVisible(), true);
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'notifications-export.zip', mimeType: 'application/zip', buffer: Buffer.concat(chunks) });
  await page.getByText('Discard the current plan and import the selected bundle?').waitFor();
  await page.getByRole('button', { name: 'Import', exact: true }).last().click();
  if (await page.getByRole('button', { name: 'Notifications', exact: true }).getAttribute('aria-expanded') === 'false') {
    await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  }
  assert.equal(await page.getByText('case_attempt', { exact: true }).isVisible(), true);
  assert.equal(await page.getByText('IFTTT_KEY', { exact: true }).isVisible(), true);
  await page.getByRole('button', { name: 'Features', exact: true }).click();
  await page.locator('#feature-notifications').uncheck();
  await page.locator('#features-heading').locator('..').locator('button').click();
  assert.equal(await page.getByRole('button', { name: 'Notifications', exact: true }).count(), 0);
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openPlanCases(page);
  const warning = page.locator('article').filter({ hasText: '1. example' }).getByRole('button', { name: 'Feature: Notifications' });
  await warning.click();
  await page.getByRole('button', { name: 'Enabled', exact: true }).click();
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  assert.equal(await page.getByText('case_attempt', { exact: true }).isVisible(), true);
  assert.equal(await page.getByText('IFTTT_KEY', { exact: true }).isVisible(), true);
  assert.deepEqual(errors, []);
});

test('authors and edits Date variables with validated locale formats', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ locale: true, variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'date-test', defaults: { locale: 'fr-CA' }, cases: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'variables');
  await page.locator('section[aria-labelledby="plan-variables-heading"]').getByRole('button', { name: 'Add' }).click();
  await page.getByRole('button', { name: 'Date', exact: true }).click();
  await page.locator('#variable-name').fill('booking');
  await page.locator('#variable-description').focus();
  await page.locator('#variable-description').blur();
  assert.equal(await page.getByText('Enter a description.').isVisible(), true);
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#variable-description').fill('Booking date');
  assert.equal(await page.getByLabel('Base date').isVisible(), true);
  assert.equal(await page.getByLabel('Offset (days)').isVisible(), true);
  assert.equal(await page.getByLabel('Date format').isVisible(), true);
  assert.equal(await page.locator('#date-base-kind').inputValue(), 'today');
  assert.equal(await page.locator('#date-offset').inputValue(), '0');
  assert.equal(await page.locator('#date-format-select').inputValue(), 'MM/dd/yyyy');
  await page.locator('#date-offset').fill('');
  await page.locator('#date-offset').blur();
  assert.equal(await page.getByText('Enter a whole number of days.').isVisible(), true);
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#date-offset').fill('29');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const dateCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'booking', exact: true }) });
  assert.equal(await dateCard.locator('.card-header .fa-calendar').count(), 1);
  assert.equal(await dateCard.getByText('Value', { exact: true }).isVisible(), true);
  await page.getByText('booking', { exact: true }).first().click();
  await page.waitForURL('**/plan/variable/**');
  assert.equal(await page.locator('#variable-page-description').inputValue(), 'Booking date');
  assert.equal(await page.getByRole('button', { name: 'Locales', exact: true }).getAttribute('aria-expanded'), 'false');
  assert.equal(await page.getByRole('button', { name: 'Matching steps', exact: true }).getAttribute('aria-expanded'), 'false');
  await page.getByRole('button', { name: 'Matching steps', exact: true }).click();
  await page.getByRole('button', { name: 'Matching cases', exact: true }).click();
  assert.equal(await page.locator('#variable-matching-cases').getByText('No matching cases').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Matching steps', exact: true }).getAttribute('aria-expanded'), 'true');
  await page.locator('#variable-page-description').fill('');
  await page.locator('#variable-page-description').blur();
  assert.equal(await page.getByText('Enter a description.').isVisible(), true);
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#variable-page-description').fill('Booking date updated');
  await page.locator('#date-base-kind').selectOption('static');
  await page.getByLabel('Specific date').fill('2024-03-01');
  await page.locator('#date-offset').fill('-1');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.locator('#locale-override-locale').selectOption('fr-CA');
  await page.locator('#locale-override-custom').fill('invalid');
  await page.locator('#locale-override-custom').blur();
  assert.equal(await page.getByText('Enter a valid date, whole-day offset, and format using yyyy, MM, and dd.').count(), 1);
  await page.locator('#locale-override-value').selectOption('yyyy-MM-dd');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('fr-CA: yyyy-MM-dd', { exact: true }).waitFor();
  assert.equal(await page.locator('#variable-page-description').inputValue(), 'Booking date updated');
  assert.equal(await page.locator('#date-offset').inputValue(), '-1');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openPlanSection(page, 'variables');
  assert.match(await page.locator('article').filter({ hasText: 'booking' }).innerText(), /2024-02-29/);
  await page.getByText('booking', { exact: true }).first().click();
  assert.equal(await page.locator('#variable-page-description').inputValue(), 'Booking date updated');
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.getByText('fr-CA: yyyy-MM-dd', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});

test('manages Text variable locales in an independent accordion', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ locale: true, variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'Hello', description: 'A greeting' } }, sharedStepsDescriptions: { welcome: 'Welcome group' }, sharedSteps: { welcome: [{ action: 'type', name: 'Welcome', description: 'Enter greeting', locator: { role: 'textbox' }, text: '{{greeting}}' }] }, cases: [{ path: 'case.json' }] };
  const steps = [{ action: 'type', name: 'Type', description: 'Enter greeting', locator: { role: 'textbox' }, text: '{{greeting}}' }, { action: 'assertText', name: 'Assert text', description: 'Check greeting', locator: { role: 'heading' }, expected: { default: '{{greeting}}' } }];
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'variable.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  assert.equal(await page.locator('#plan-variables-card .badge').textContent(), '1');
  assert.equal(await page.locator('#plan-variables-count').textContent(), '1 variable');
  await openPlanSection(page, 'variables');
  const variableCard = page.locator('section[aria-labelledby="plan-variables-heading"] article').filter({ has: page.getByText('greeting', { exact: true }) });
  assert.equal(await variableCard.locator('.card-header a.text-reset.stretched-link').count(), 1);
  assert.equal(await variableCard.locator('.card-header .fa-font').count(), 1);
  assert.equal(await variableCard.getByText('Value', { exact: true }).isVisible(), true);
  assert.equal(await variableCard.getByText('Text', { exact: true }).getAttribute('class'), 'visually-hidden');
  assert.equal((await variableCard.locator('.card-body').first().textContent()).trim(), 'A greeting');
  assert.equal(await variableCard.getByText('Hello', { exact: true }).count(), 1);
  assert.ok(await variableCard.locator('.step-card-pattern i.fa-font').count() > 0);
  assert.equal(await variableCard.locator('.card-footer').getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  assert.equal(await variableCard.locator('.card-footer').getByRole('button', { name: 'Remove', exact: true }).count(), 1);
  assert.equal(await variableCard.getByText('Matching cases', { exact: true }).count(), 1);
  assert.equal(await variableCard.getByText('2 matching steps', { exact: true }).count(), 0);
  assert.equal(await variableCard.getByText('example', { exact: true }).count(), 1);
  assert.equal(await variableCard.getByText('example: Type', { exact: true }).count(), 1);
  assert.equal(await variableCard.getByText('example: Assert text', { exact: true }).count(), 1);
  assert.equal(await variableCard.getByText('Matching shared step groups', { exact: true }).count(), 1);
  assert.equal(await variableCard.getByText('welcome', { exact: true }).count(), 1);
  await variableCard.locator('.card-body').first().click();
  await page.waitForURL('**/plan/variable/**');
  const heading = page.getByRole('button', { name: 'Locales', exact: true });
  assert.equal(await heading.getAttribute('aria-expanded'), 'false');
  assert.equal(await heading.locator('.badge').textContent(), '0');
  assert.equal(await page.locator('#variable-locales-count').textContent(), 'No additional locales');
  assert.equal(await page.getByRole('button', { name: 'Matching steps', exact: true }).locator('.badge').textContent(), '2');
  assert.equal(await page.locator('#variable-matching-steps-count').textContent(), '2 matching steps');
  assert.equal(await page.getByRole('button', { name: 'Matching cases', exact: true }).locator('.badge').textContent(), '1');
  assert.equal(await page.locator('#variable-matching-cases-count').textContent(), '1 matching case');
  await page.getByRole('button', { name: 'Matching cases', exact: true }).click();
  await page.locator('#variable-matching-cases').getByRole('link', { name: '1. example', exact: true }).waitFor();
  await heading.click();
  const locales = page.locator('#variable-locales');
  assert.equal(await locales.locator('p.visually-hidden').textContent(), 'No additional locales have been defined for this variable.');
  await page.getByRole('button', { name: 'Matching steps', exact: true }).click();
  await page.locator('#variable-matching-steps').getByRole('link', { name: '1. Type', exact: true }).waitFor();
  await page.locator('#variable-matching-steps').getByRole('link', { name: '2. Assert text', exact: true }).waitFor();
  assert.equal(await heading.getAttribute('aria-expanded'), 'true');
  await locales.getByRole('button', { name: 'Add', exact: true }).click();
  await page.locator('#locale-override-locale').selectOption('fr-CA');
  await page.locator('#locale-override-value').fill('Bonjour');
  await page.locator('#locale-override-heading').locator('xpath=ancestor::form').getByRole('button', { name: 'Save', exact: true }).click();
  await locales.getByText('fr-CA: Bonjour', { exact: true }).waitFor();
  assert.equal(await locales.getByRole('button', { name: 'Edit', exact: true }).locator('.fa-pen').count(), 1);
  assert.equal(await locales.getByRole('button', { name: 'Remove', exact: true }).locator('.fa-minus').count(), 1);
  assert.equal(await heading.locator('.badge').textContent(), '1');
  await page.locator('.btn-toolbar').getByRole('button', { name: 'View', exact: true }).click();
  assert.equal(await heading.getAttribute('aria-expanded'), 'true');
  assert.equal(await locales.getByRole('button', { name: 'Add', exact: true }).count(), 0);
  await page.locator('.btn-toolbar').getByRole('button', { name: 'Edit', exact: true }).click();
  await locales.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class, "modal-content")]').getByRole('button', { name: 'Remove', exact: true }).click();
  await locales.locator('p.visually-hidden').waitFor({ state: 'attached' });
  assert.equal(await heading.locator('.badge').textContent(), '0');
  await page.locator('#variable-matching-cases').getByRole('link', { name: '1. example', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
});

test('resolves individual variable tokens in step card values and locators', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ locale: true, variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const variables = { first: { default: 'alpha', locales: { 'fr-CA': 'un' } }, second: { default: 'beta', locales: { 'fr-CA': 'deux' } }, secret: { default: { env: 'SYNTHETIC_SECRET' } } };
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'fr-CA' }, variables, cases: [{ path: 'case.json' }] };
  const steps = [
    { action: 'type', name: 'Type', description: 'Enter values', locator: { label: '{{first}}' }, text: '{{first}} / {{second}} / {{secret}}' },
    { action: 'assertText', name: 'Assert text', description: 'Check values', locator: { css: '[data-name="{{first}}"]', innerText: '{{second}}' }, expected: { default: '{{first}}', locales: { 'fr-CA': '{{second}} / {{first}}' } } },
    { action: 'click', name: 'Click', description: 'Click target', locator: { role: 'button', name: '{{first}}' } },
  ];
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'tokens.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanSection(page, 'cases');
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('button', { name: 'Steps', exact: true }).click();
  const type = page.locator('article').filter({ has: page.getByRole('link', { name: '1. Type', exact: true }) });
  const assertion = page.locator('article').filter({ has: page.getByRole('link', { name: '2. Assert text', exact: true }) });
  const click = page.locator('article').filter({ has: page.getByRole('link', { name: '3. Click', exact: true }) });
  assert.equal(await type.locator(':scope > .card-body').count(), 3);
  assert.equal(await type.locator('section[aria-label="Locator"]').count(), 1);
  assert.equal(await type.locator('section[aria-label="Locator"]').getByText('un', { exact: true }).count(), 1);
  assert.equal(await type.locator(':scope > .card-body').nth(2).getByText('Value', { exact: true }).count(), 1);
  assert.equal(await assertion.locator(':scope > .card-body').nth(2).getByText('Value', { exact: true }).count(), 1);
  assert.equal(await click.locator(':scope > .card-body').count(), 2);
  assert.equal(await click.locator('section[aria-label="Locator"]').getByText('un', { exact: true }).count(), 1);
  assert.deepEqual(await type.locator('code[title="Variable: first (fr-CA)"]').allTextContents(), ['un', 'un']);
  assert.deepEqual(await type.locator('code[title="Variable: second (fr-CA)"]').allTextContents(), ['deux']);
  assert.deepEqual(await type.locator('code[title="Variable: secret"]').allTextContents(), ['[redacted]']);
  assert.deepEqual(await assertion.locator('code[title="Variable: first (fr-CA)"]').allTextContents(), ['un', 'un']);
  assert.deepEqual(await assertion.locator('code[title="Variable: second (fr-CA)"]').allTextContents(), ['deux', 'deux']);
  assert.deepEqual(await click.locator('code[title="Variable: first (fr-CA)"]').allTextContents(), ['un']);
  assert.doesNotMatch(await type.innerText(), /Variable:/);
});

test('imports, recovers, exports and reimports Date variables and references', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ locale: true, variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const date = { type: 'date', base: '2024-03-01', offsetDays: -1, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } };
  const plan = { version: 1, id: 'date-roundtrip', defaults: { locale: 'fr-CA' }, variables: { booking: date }, cases: [{ path: 'case.json' }] };
  const testCase = { version: 1, id: 'example', variables: { caseDate: date }, dataSets: { default: { dataDate: date } }, steps: [{ action: 'fill', name: 'Fill', description: 'Test Step', locator: { css: '#date' }, value: '{{booking}}', variables: { stepDate: date } }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'date.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.match(await page.locator('article').filter({ hasText: 'booking' }).innerText(), /2024-02-29/);
  await page.getByText('Saved locally.', { exact: true }).waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.waitForURL('**/plan');
  assert.match(await page.locator('article').filter({ hasText: 'booking' }).innerText(), /2024-02-29/);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const bytes = Buffer.concat(chunks);
  const entries = unzipSync(bytes);
  assert.deepEqual(JSON.parse(strFromU8(entries['plan.json'])).variables, plan.variables);
  assert.deepEqual(JSON.parse(strFromU8(entries['case.json'])), testCase);
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'date-export.zip', mimeType: 'application/zip', buffer: bytes });
  await page.getByText('Discard the current plan and import the selected bundle?').waitFor();
  await page.getByRole('button', { name: 'Import', exact: true }).last().click();
  assert.match(await page.locator('article').filter({ hasText: 'booking' }).innerText(), /2024-02-29/);
  assert.deepEqual(errors, []);
});

test('authors Case retries and checkpoint cards without losing them', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'cases/example.json' }] };
  const testCase = { version: 1, id: 'example', settings: { timeout: 5000 }, steps: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  const count = page.locator('#case-retry-count-0');
  assert.equal(await count.inputValue(), '0');
  await count.fill('');
  await count.blur();
  assert.equal(await page.getByText('Enter a whole number from 0 to 9007199254740991.').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  for (const invalid of ['-1', '1.5', '9007199254740992']) {
    await count.fill(invalid);
    await count.blur();
    assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
    assert.equal(await page.getByText('Enter a whole number from 0 to 9007199254740991.').count(), 1);
  }
  await count.fill('2');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await count.inputValue(), '2');
  await page.locator('#case-id-0').fill('updated-case');
  await page.locator('#case-name-0').fill('updated-case');
  await page.locator('#case-description-0').fill('A case with retries');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('heading', { name: '1. updated-case', exact: true }).waitFor();
  const steps = page.locator('section[aria-label="Case details"]');
  await steps.getByRole('link', { name: '1. Navigate', exact: true }).click();
  await page.locator('#step-description').fill('Navigate description\nSecond line');
  assert.equal(await page.locator('#step-description').inputValue(), 'Navigate description\nSecond line');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Apply step details', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await steps.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Retry checkpoint', exact: true }).click();
  await page.locator('#checkpoint-description').fill('Initial checkpoint');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const checkpoint = steps.locator('article').filter({ hasText: '2. Retry checkpoint' });
  await checkpoint.waitFor();
  assert.equal(await checkpoint.getByText('Initial checkpoint', { exact: true }).count(), 1);
  assert.equal(await checkpoint.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await checkpoint.getByRole('link', { name: '2. Retry checkpoint', exact: true }).click();
  await page.waitForURL('**/plan/card/0/step/1');
  await page.locator('#step-description').fill('Checkpoint description\nSecond line');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#step-description').inputValue(), 'Checkpoint description\nSecond line');
  await page.getByRole('button', { name: 'Apply step details', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await checkpoint.getByRole('button', { name: 'Clone', exact: true }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await steps.getByText('3. Retry checkpoint', { exact: true }).waitFor();
  await steps.locator('article').filter({ hasText: '3. Retry checkpoint' }).getByRole('button', { name: 'Promote' }).click();
  await steps.locator('article').filter({ hasText: '2. Retry checkpoint' }).getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).last().click();
  await steps.getByText('3. Retry checkpoint', { exact: true }).waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.equal(exportedCase.id, 'updated-case');
  assert.deepEqual(exportedCase.settings, { timeout: 5000, retryCount: 2 });
  assert.deepEqual(exportedCase.steps, [{ ...testCase.steps[0], description: 'Navigate description\nSecond line' }, { action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'Checkpoint description\nSecond line' }]);
  let saved;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    saved = await page.evaluate(async () => {
      const request = indexedDB.open('stagehand-editor-recovery');
      const database = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const read = database.transaction('drafts').objectStore('drafts').get('active-plan');
      const record = await new Promise((resolve, reject) => {
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      database.close();
      return record?.draft?.cases?.['cases/example.json'];
    });
    if (saved?.id === 'updated-case' && saved?.settings?.retryCount === 2 && saved?.steps?.length === 2 && saved.steps[1]?.action === 'retryCheckpoint') {
      break;
    }
    await page.waitForTimeout(100);
  }
  assert.equal(saved?.id, 'updated-case');
  assert.equal(saved?.settings?.retryCount, 2);
  assert.equal(saved?.steps?.[1]?.action, 'retryCheckpoint');
  assert.equal(saved?.steps?.[1]?.description, 'Checkpoint description\nSecond line');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  assert.equal(await page.locator('#case-retry-count-0').inputValue(), '2');
  await page.getByText('2. Retry checkpoint', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});

test('creates and edits a Fill Step through its dialog, card, and page', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'hello' } }, cases: [{ path: 'cases/example.json' }] };
  const testCase = { version: 1, id: 'example', steps: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await page.locator('#step-choose-role').evaluate((element) => element.click());
  await page.locator('#fill-description').fill('Test Step');
  await page.locator('#fill-role').fill('textbox');
  await page.locator('#fill-name').fill('Name');
  await page.locator('#fill-value').fill('before');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const card = page.locator('article').filter({ hasText: '2. Fill' });
  await card.getByText('before', { exact: true }).waitFor();
  assert.equal(await card.getByText('Test Step', { exact: true }).count(), 1);
  assert.equal(await page.locator('#case-steps-card-0 .badge').textContent(), '2');
  assert.equal(await page.locator('#case-steps-count-0').textContent(), '2 steps');
  await card.getByRole('link', { name: '2. Fill', exact: true }).click();
  const fillDetails = page.locator('section[aria-label="Fill step details"]');
  assert.deepEqual(await readStepHeadings(fillDetails), ['Waits Before', 'Locator', 'Value', 'Waits After']);
  assert.equal(await fillDetails.getByRole('button', { name: 'Waits Before', exact: true }).locator('.badge').textContent(), '0');
  assert.equal(await fillDetails.getByRole('button', { name: 'Waits After', exact: true }).locator('.badge').textContent(), '0');
  assert.equal(await page.locator('#click-before-waits-count').textContent(), 'No waits');
  for (const [heading, id] of [['Waits Before', 'before'], ['Waits After', 'after']]) {
    await fillDetails.getByRole('button', { name: heading, exact: true }).click();
    const emptyMessage = fillDetails.locator(`section[aria-labelledby="${id}-waits-heading"] p.visually-hidden`);
    assert.equal(await emptyMessage.textContent(), 'No waits have been defined for this step.');
  }
  await fillDetails.getByRole('button', { name: 'Value', exact: true }).click();
  assert.equal(await page.locator('#type-text-1').inputValue(), 'before');
  await page.locator('#type-text-1').fill('{{greeting}}');
  assert.equal(await page.locator('#type-text-1').inputValue(), '{{greeting}}');
  await page.locator('#type-text-1').fill('after');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await openStepPanel(fillDetails.getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-role`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-value').inputValue(), 'textbox');
  await page.locator('#locator-name').fill('Updated name');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Fill' }).getByText('after', { exact: true }).waitFor();
  await page.locator('article').filter({ hasText: '2. Fill' }).getByText(/Updated name/).waitFor();
  for (const [kind, value] of [['css', '#startDate'], ['xpath', '//input[@id="startDate"]'], ['label', 'Start date']]) {
    await page.locator('article').filter({ hasText: '2. Fill' }).getByRole('link', { name: '2. Fill', exact: true }).click();
    await openStepPanel(fillDetails.getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(value);
    if (kind === 'xpath') {
      await page.locator('#locator-inner-text').fill('XPath target');
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '2. Fill' }).getByText(value, { exact: false }).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '2. Fill' }).getByText(/XPath target/).waitFor();
    }
  }
  assert.equal(await page.locator('article').filter({ hasText: '2. Fill' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#fill-description').fill('Test Step');
  await page.locator('#fill-locator-value').fill('#other');
  await page.locator('#fill-locator-inner-text').fill('   ');
  await page.locator('#fill-locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#fill-locator-inner-text').fill('Initial');
  await page.locator('#fill-value').fill('new value');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('article').filter({ hasText: '3. Fill' }).getByText('#other', { exact: false }).waitFor();
  await page.locator('article').filter({ hasText: '3. Fill' }).getByText(/Initial/).waitFor();
  await page.getByRole('link', { name: '3. Fill', exact: true }).click();
  await openStepPanel(fillDetails.getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Initial');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated');
  await page.locator('#locator-value').fill('#updated');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '3. Fill' }).getByText(/Updated/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '3. Fill' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[1].locator, { label: 'Start date' });
  assert.deepEqual(exportedCase.steps[2].locator, { css: '#updated', innerText: 'Updated' });
});

test('creates and edits a Type Step through its dialog, card, and page', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal', { bubbles: true })); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal', { bubbles: true })); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { zebra: { default: 'last' }, greeting: { default: 'hello' }, alpha: { default: 'first' } }, cases: [{ path: 'cases/example.json' }] };
  const testCase = { version: 1, id: 'example', steps: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('#step-choose-role').evaluate((element) => element.click());
  await page.locator('#type-description').fill('Test Step');
  await page.locator('#type-role').fill('textbox');
  await page.locator('#type-name').fill('Name');
  await page.locator('#type-text').fill('before');
  await page.locator('#type-text').evaluate((input) => { input.focus(); input.setSelectionRange(3, 3); });
  await page.locator('#type-text').pressSequentially('{{g');
  await page.locator('#type-text').press('Enter');
  assert.equal(await page.locator('#type-text').inputValue(), 'bef{{greeting}}ore');
  await page.locator('#type-text').fill('before');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const card = page.locator('article').filter({ hasText: '2. Type' });
  await card.getByText('before', { exact: true }).waitFor();
  await card.getByRole('link', { name: '2. Type', exact: true }).click();
  const typeDetails = page.locator('section[aria-label="Type step details"]');
  assert.deepEqual(await readStepHeadings(typeDetails), ['Waits Before', 'Locator', 'Text', 'Waits After']);
  const beforeWaits = typeDetails.getByRole('button', { name: 'Waits Before', exact: true });
  assert.equal(await beforeWaits.getAttribute('aria-expanded'), 'false');
  await beforeWaits.click();
  assert.equal(await beforeWaits.getAttribute('aria-expanded'), 'true');
  assert.equal(await typeDetails.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add', exact: true }).isVisible(), true);
  await beforeWaits.click();
  assert.equal(await beforeWaits.getAttribute('aria-expanded'), 'false');
  await beforeWaits.click();
  assert.equal(await beforeWaits.getAttribute('aria-expanded'), 'true');
  await typeDetails.getByRole('button', { name: 'Text', exact: true }).click();
  assert.equal(await page.locator('#type-text-1').inputValue(), 'before');
  await page.locator('#type-text-1').evaluate((input) => { input.focus(); input.setSelectionRange(3, 3); });
  await page.locator('#type-text-1').pressSequentially('{{');
  await page.waitForFunction(() => document.querySelector('#type-text-1')?.value === 'bef{{alpha}}ore');
  assert.equal(await page.locator('#type-text-1').evaluate((input) => input.value.slice(input.selectionStart, input.selectionEnd)), 'alpha}}');
  await page.locator('#type-text-1').pressSequentially('g');
  await page.waitForFunction(() => document.querySelector('#type-text-1')?.value === 'bef{{greeting}}ore');
  assert.equal(await page.locator('#type-text-1').evaluate((input) => input.value.slice(input.selectionStart, input.selectionEnd)), 'reeting}}');
  await page.locator('#type-text-1').press('Enter');
  assert.equal(await page.locator('#type-text-1').inputValue(), 'bef{{greeting}}ore');
  await page.locator('#type-text-1').fill('{{greeting}}');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await openStepPanel(typeDetails.getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-role`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-value').inputValue(), 'textbox');
  await page.locator('#locator-name').fill('Updated name');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  const updated = page.locator('article').filter({ hasText: '2. Type' });
  await updated.getByText('hello', { exact: true }).waitFor();
  await updated.getByText(/Updated name/).waitFor();
  await updated.locator('code[title^="Variable: greeting"]').waitFor();
  for (const [kind, value] of [['css', '#name'], ['xpath', '//input[@id="name"]'], ['label', 'Name']]) {
    await page.locator('article').filter({ hasText: '2. Type' }).getByRole('link', { name: '2. Type', exact: true }).click();
    await openStepPanel(typeDetails.getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(value);
    if (kind === 'xpath') {
      await page.locator('#locator-inner-text').fill('Variable target');
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '2. Type' }).getByText(value, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '2. Type' }).locator('code[title^="Variable: greeting"]').waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '2. Type' }).getByText(/Variable target/).waitFor();
    }
  }
  assert.equal(await page.locator('article').filter({ hasText: '2. Type' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#type-description').fill('Test Step');
  await page.locator('#type-locator-value').fill('#other');
  await page.locator('#type-locator-inner-text').fill('   ');
  await page.locator('#type-locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#type-locator-inner-text').fill('Initial target');
  await page.locator('#type-text').fill('new text');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('article').filter({ hasText: '3. Type' }).getByText('#other', { exact: false }).waitFor();
  await page.getByRole('link', { name: '3. Type', exact: true }).click();
  await openStepPanel(typeDetails.getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Initial target');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated target');
  await page.locator('#locator-value').fill('[data-office=""]');
  await page.locator('#locator-value').fill('[data-office="{{greeting}}"]');
  assert.equal(await page.locator('#locator-value').inputValue(), '[data-office="{{greeting}}"]');
  await page.locator('#locator-value').fill('#updated');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '3. Type' }).getByText(/Updated target/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '3. Type' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  let download;
  try {
    download = await downloadPromise;
  } catch (error) {
    const state = await page.evaluate(() => ({ url: location.href, dialogs: [...document.querySelectorAll('[role="dialog"], .modal')].filter((element) => getComputedStyle(element).display !== 'none').map((element) => element.textContent?.trim()) }));
    throw new Error(`Type Step export did not start a download. Page state: ${JSON.stringify(state)}`, { cause: error });
  }
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[1], { action: 'type', name: 'Type', description: 'Test Step', locator: { label: 'Name' }, text: '{{greeting}}' });
  assert.deepEqual(exportedCase.steps[2], { action: 'type', name: 'Type', description: 'Test Step', locator: { css: '#updated', innerText: 'Updated target' }, text: 'new text' });
});

test('creates and edits Click Steps without losing their settings', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ overrides: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'cases/example.json' }] };
  const original = { action: 'click', name: 'Click', locator: { role: 'button', name: 'Before' }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], scrollIntoView: false, variables: { sample: { default: 'value' } } };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  const quickAdd = page.getByRole('group', { name: 'Quick add steps' });
  for (const label of ['Navigate', 'Click', 'Type', 'Fill', 'Select option', 'Assert text', 'Assert HTML', 'Assert value']) {
    const quickButton = quickAdd.getByRole('button', { name: `Add ${label}`, exact: true });
    assert.equal(await quickButton.getAttribute('title'), `Add ${label}`);
    await quickButton.click();
    if (label !== 'Navigate') {
      await page.locator('#step-locator-chooser-heading').waitFor();
      await page.locator('#step-choose-role').evaluate((element) => element.click());
    }
    await page.getByRole('heading', { name: label, exact: true }).waitFor();
    if (label !== 'Navigate') {
      const form = page.getByRole('heading', { name: label, exact: true }).locator('xpath=ancestor::form');
      assert.equal(await form.locator('input[id*="locator-choice-"]').count(), 0);
    }
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  }
  for (const kind of ['css', 'xpath', 'label', 'role']) {
    await quickAdd.getByRole('button', { name: 'Add Click', exact: true }).evaluate((element) => element.click());
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    const dialog = page.locator('#click-step-heading').locator('xpath=ancestor::form');
    await dialog.waitFor();
    assert.equal(await dialog.locator('input[name="click-locator-type"]').count(), 0);
    assert.equal(await dialog.locator(kind === 'role' ? '#click-role' : '#click-locator-value').count(), 1);
    assert.equal(await dialog.locator('#click-locator-inner-text').count(), kind === 'css' || kind === 'xpath' ? 1 : 0);
    await dialog.getByRole('button', { name: 'Reset', exact: true }).evaluate((element) => element.click());
    assert.equal(await dialog.locator(kind === 'role' ? '#click-role' : '#click-locator-value').count(), 1);
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).evaluate((element) => element.click());
  }
  await quickAdd.getByRole('button', { name: 'Add Click', exact: true }).evaluate((element) => element.click());
  await page.locator('#step-locator-chooser-heading').waitFor();
  await page.locator('#step-locator-chooser-heading').locator('..').getByRole('button', { name: 'Close', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('#click-step-heading').count(), 0);
  await quickAdd.getByRole('button', { name: 'Add Retry checkpoint', exact: true }).click();
  const checkpointDialog = page.locator('#checkpoint-heading').locator('..').locator('..');
  await checkpointDialog.getByRole('heading', { name: 'Retry checkpoint', exact: true }).waitFor();
  assert.equal(await checkpointDialog.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await checkpointDialog.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await page.getByRole('link', { name: '2. Retry checkpoint', exact: true }).count(), 0);
  const clickCard = page.getByRole('article').filter({ has: page.getByRole('link', { name: '1. Click', exact: true }) });
  assert.equal(await clickCard.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await clickCard.getByRole('button', { name: 'Clone', exact: true }).click();
  await page.locator('#confirmation-heading').waitFor();
  assert.match(page.url(), /\/plan\/card\/0$/);
  await page.getByRole('button', { name: 'No', exact: true }).click();
  const descriptionBounds = await clickCard.getByText('Context', { exact: true }).boundingBox();
  assert.ok(descriptionBounds);
  await page.mouse.click(descriptionBounds.x + descriptionBounds.width / 2, descriptionBounds.y + descriptionBounds.height / 2);
  await page.waitForURL('**/plan/card/0/step/0');
  const clickDetails = page.locator('section[aria-label="Click step details"]');
  await clickDetails.getByRole('heading', { name: 'Waits Before', exact: true }).waitFor();
  assert.deepEqual(await readStepHeadings(clickDetails), ['Waits Before', 'Locator', 'Waits After', 'Overrides']);
  assert.equal(await clickDetails.getByRole('button', { name: 'Locator', exact: true }).getAttribute('aria-expanded'), 'false');
  await openStepPanel(clickDetails.getByRole('button', { name: 'Locator', exact: true }));
  const locatorPattern = clickDetails.locator('#click-locator .step-card-pattern[aria-hidden="true"]');
  assert.ok(await locatorPattern.locator('.step-card-pattern-row .fa-user-tag').count() > 0);
  assert.ok(await locatorPattern.locator('.step-card-pattern-row').count() > 0);
  assert.equal(await clickDetails.getByRole('button', { name: 'Change', exact: true }).locator('.fa-right-left').count(), 1);
  await openStepPanel(clickDetails.getByRole('button', { name: 'Waits Before', exact: true }));
  await clickDetails.getByRole('link', { name: '1. Wait for delay', exact: true }).waitFor();
  await openStepPanel(clickDetails.getByRole('button', { name: 'Waits After', exact: true }));
  await clickDetails.getByRole('link', { name: '1. Wait for page state', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Overrides', exact: true }).click();
  const overrides = page.locator('#click-overrides');
  await overrides.locator('#click-0-timeout').fill('7000');
  await page.getByRole('button', { name: 'Overrides', exact: true }).click();
  await page.getByRole('button', { name: 'Overrides', exact: true }).click();
  assert.equal(await overrides.locator('#click-0-timeout').inputValue(), '7000');
  await overrides.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Overrides', exact: true }).click();
  await page.locator('#step-description').fill('Updated context');
  await page.getByRole('button', { name: 'Apply step details', exact: true }).click();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-role`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-value').inputValue(), 'button');
  await page.locator('#locator-name').fill('After');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.locator('article').filter({ hasText: '1. Click' }).locator('section[aria-label="Locator"]').getByText('Accessible name: After', { exact: true }).waitFor();
  for (const [kind, target] of [['css', '#submit'], ['xpath', '//button[@id="submit"]'], ['label', 'Submit']]) {
    await page.locator('article').filter({ hasText: '1. Click' }).getByRole('link', { name: '1. Click', exact: true }).click();
    await openStepPanel(page.getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(target);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.waitForURL('**/plan/card/0');
    await openCaseSteps(page);
    await page.locator('article').filter({ hasText: '1. Click' }).getByText(target, { exact: false }).waitFor();
  }
  assert.equal(await page.locator('article').filter({ hasText: '1. Click' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Click', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#click-description').fill('Test Step');
  await page.locator('#click-locator-value').fill('#new');
  await page.locator('#click-locator-inner-text').fill('New target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Click' }).getByText(/#new/).waitFor();
  await page.locator('article').filter({ hasText: '2. Click' }).getByText(/New target/).waitFor();
  await page.getByRole('link', { name: '2. Click', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'New target');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated target');
  await page.locator('#locator-value').fill('#updated');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.locator('article').filter({ hasText: '2. Click' }).getByText(/Updated target/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '2. Click' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Click', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#click-description').fill('Test Step');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, description: 'Updated context', timeout: 7000, locator: { label: 'Submit' } });
  assert.deepEqual(exportedCase.steps[1], { action: 'click', name: 'Click', description: 'Test Step', locator: { css: '#updated', innerText: 'Updated target' } });
  await quickAdd.getByRole('button', { name: 'Add Click', exact: true }).evaluate((element) => element.click());
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#click-description').fill('Quick CSS click');
  await page.locator('#click-locator-value').fill('#quick-target');
  await page.locator('#click-step-heading').locator('xpath=ancestor::form').locator('button[type="submit"]').evaluate((element) => element.click());
  await page.locator('article').filter({ hasText: '3. Click' }).getByText(/#quick-target/).waitFor();
});

test('creates and edits Navigate Steps without losing their settings', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { site: { default: 'example.test' } }, cases: [{ path: 'cases/example.json' }] };
  const original = { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'old.test', description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], variables: { sample: { default: 'value' } } };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Navigate', exact: true }).click();
  assert.deepEqual(await readStepHeadings(page.locator('section[aria-label="Navigate step details"]')), ['Waits Before', 'Navigate URL', 'Waits After']);
  assert.equal(await page.getByRole('button', { name: 'Navigate URL', exact: true }).locator('abbr[title="Uniform Resource Locator"]').count(), 1);
  await page.getByRole('button', { name: 'French (Canada)', exact: true }).evaluate((element) => element.click());
  const frenchUrlHeading = page.getByRole('button', { name: 'URL de navigation', exact: true });
  await frenchUrlHeading.waitFor();
  const hasSpaceAfterUrl = await frenchUrlHeading.evaluate((button) => {
    button.style.display = 'flex';
    const abbreviation = button.querySelector('abbr');
    const walker = document.createTreeWalker(abbreviation.parentElement, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode()) !== null) {
      const index = node.textContent.indexOf('de navigation');
      if (index < 0) continue;
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      return range.getBoundingClientRect().left > abbreviation.getBoundingClientRect().right;
    }
    return false;
  });
  assert.equal(hasSpaceAfterUrl, true);
  await page.getByRole('button', { name: 'Anglais (Canada)', exact: true }).evaluate((element) => element.click());
  await page.locator('section[aria-label="Navigate step details"]').getByRole('button', { name: 'Navigate URL', exact: true }).click();
  assert.equal(await page.locator('#navigate-protocol-0').inputValue(), 'https://');
  assert.equal(await page.locator('#type-text-0').inputValue(), 'old.test');
  assert.equal(await page.locator('label[for="type-text-0"] abbr').getAttribute('title'), 'Uniform Resource Locator');
  await page.locator('#type-text-0').fill('http://changed.test/path');
  assert.equal(await page.locator('#navigate-protocol-0').inputValue(), 'http://');
  assert.equal(await page.locator('#type-text-0').inputValue(), 'changed.test/path');
  await page.locator('#navigate-protocol-0').selectOption('http://');
  await page.locator('#type-text-0').evaluate((input) => { input.focus(); input.select(); });
  await page.locator('#type-text-0').fill('{{site}}');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '1. Navigate' }).getByText(/example\.test/).waitFor();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Navigate', exact: true }).click();
  await page.locator('#navigate-description').fill('Test Step');
  assert.equal(await page.locator('label[for="navigate-url"] abbr').getAttribute('title'), 'Uniform Resource Locator');
  assert.equal(await page.getByText('Enter the address without the protocol, such as example.com.').count(), 0);
  await page.locator('#navigate-url').fill('http://new.test');
  assert.equal(await page.locator('#navigate-protocol').inputValue(), 'http://');
  assert.equal(await page.locator('#navigate-url').inputValue(), 'new.test');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const newNavigate = page.locator('article').filter({ hasText: '2. Navigate' });
  try {
    await newNavigate.getByText(/new\.test/).waitFor({ timeout: 5000 });
  } catch (error) {
    const dialog = page.locator('[aria-labelledby="navigate-step-heading"]');
    const dialogText = await dialog.count() ? await dialog.innerText() : '(closed)';
    const input = dialog.locator('#navigate-url');
    const inputState = await input.count() ? { value: await input.inputValue(), invalid: await input.evaluate((element) => element.classList.contains('is-invalid')) } : undefined;
    const cards = await page.locator('article').allInnerTexts();
    const savedCase = await page.evaluate(async () => {
      const request = indexedDB.open('stagehand-editor-recovery');
      const database = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const read = database.transaction('drafts').objectStore('drafts').get('active-plan');
      const record = await new Promise((resolve, reject) => {
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      database.close();
      return record?.draft?.cases?.['cases/example.json'];
    });
    const validation = savedCase === undefined ? undefined : validateCase({ ...savedCase, steps: [...savedCase.steps, { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: inputState?.value }] });
    throw new Error(`Navigate card was not displayed. Dialog: ${dialogText}; input: ${JSON.stringify(inputState)}; cards: ${JSON.stringify(cards)}; page errors: ${JSON.stringify(errors)}; candidate validation: ${JSON.stringify(validation)}`, { cause: error });
  }
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, protocol: 'http://', url: '{{site}}' });
  assert.deepEqual(exportedCase.steps[1], { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: 'new.test' });
});

test('creates and edits Select option Steps without losing settings or mixing selection modes', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { choice: { default: 'Example' } }, cases: [{ path: 'cases/example.json' }] };
  const original = { action: 'selectOption', name: 'Select option', locator: { role: 'combobox', name: 'Choice' }, value: 'old', description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], scrollIntoView: false, variables: { sample: { default: 'value' } } };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Select option', exact: true }).click();
  assert.deepEqual(await readStepHeadings(page.locator('section[aria-label="Select option step details"]')), ['Waits Before', 'Locator', 'Selection', 'Waits After']);
  await page.locator('section[aria-label="Select option step details"]').getByRole('button', { name: 'Selection', exact: true }).click();
  await page.locator('#select-mode-label-0').check();
  await page.locator('#type-text-0').evaluate((input) => { input.focus(); input.select(); });
  await page.locator('#type-text-0').fill('{{choice}}');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '1. Select option' }).getByText(/Example/).waitFor();
  for (const [kind, target] of [['css', '#choice'], ['xpath', '//select[@id="choice"]'], ['label', 'Choose one']]) {
    await page.locator('article').filter({ hasText: '1. Select option' }).getByRole('link', { name: '1. Select option', exact: true }).click();
    await openStepPanel(page.locator('section[aria-label="Select option step details"]').getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(target);
    if (kind === 'xpath') {
      await page.locator('#locator-inner-text').fill('Available');
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Select option' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Select option' }).locator('code[title^="Variable: choice"]').waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Select option' }).getByText(/Available/).waitFor();
    }
  }
  assert.equal(await page.locator('article').filter({ hasText: '1. Select option' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Select option', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#select-option-description').fill('Test Step');
  await page.locator('#select-option-locator-value').fill('#new-choice');
  await page.locator('#select-option-locator-inner-text').fill('   ');
  await page.locator('#select-option-locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#select-option-locator-inner-text').fill('Initial target');
  await page.locator('#select-option-by-label').check();
  await page.locator('#select-option-selection').fill('New');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Select option' }).getByText(/New/).waitFor();
  await page.getByRole('link', { name: '2. Select option', exact: true }).click();
  await openStepPanel(page.locator('section[aria-label="Select option step details"]').getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Initial target');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated target');
  await page.locator('#locator-value').fill('#updated-choice');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Select option' }).getByText(/Updated target/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '2. Select option' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  const { value: _value, ...withoutValue } = original;
  assert.deepEqual(exportedCase.steps[0], { ...withoutValue, locator: { label: 'Choose one' }, label: '{{choice}}' });
  assert.deepEqual(exportedCase.steps[1], { action: 'selectOption', name: 'Select option', description: 'Test Step', locator: { css: '#updated-choice', innerText: 'Updated target' }, label: 'New' });
});

test('creates and edits Assert text Steps while preserving settings and handling locales', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true, locale: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'Hello' } }, cases: [{ path: 'cases/example.json' }] };
  const original = { action: 'assertText', name: 'Assert text', locator: { role: 'heading', name: 'Title' }, expected: { default: 'Before', locales: { 'fr-CA': 'Avant' } }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], soft: true };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Assert text', exact: true }).click();
  assert.deepEqual(await readStepHeadings(page.locator('section[aria-label="Assert text step details"]')), ['Waits Before', 'Locator', 'Expected text', 'Waits After', 'Locales']);
  await page.locator('section[aria-label="Assert text step details"]').getByRole('button', { name: 'Expected text', exact: true }).click();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*Avant/).waitFor();
  await page.locator('#assert-text-expected-0').fill('');
  await page.locator('#assert-text-expected-0').fill('{{greeting}}');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  for (const [kind, target] of [['css', '#title'], ['xpath', '//h1[@id="title"]'], ['label', 'Title']]) {
    await page.locator('article').filter({ hasText: '1. Assert text' }).getByRole('link', { name: '1. Assert text', exact: true }).click();
    await openStepPanel(page.locator('section[aria-label="Assert text step details"]').getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(target);
    if (kind === 'xpath') {
      await page.locator('#locator-inner-text').fill('Target text');
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Assert text' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Assert text' }).locator('code[title^="Variable: greeting"]').waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Assert text' }).getByText(/Target text/).waitFor();
    }
  }
  assert.equal(await page.locator('article').filter({ hasText: '1. Assert text' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Assert text', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#assert-text-description').fill('Test Step');
  await page.locator('#assert-text-locator-value').fill('#new-title');
  await page.locator('#assert-text-locator-inner-text').fill('   ');
  await page.locator('#assert-text-locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#assert-text-locator-inner-text').fill('Initial target');
  await page.locator('#assert-text-expected').fill('New');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: '2. Assert text', exact: true }).waitFor();
  await page.getByRole('link', { name: '2. Assert text', exact: true }).click();
  await openStepPanel(page.locator('section[aria-label="Assert text step details"]').getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Initial target');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated target');
  await page.locator('#locator-value').fill('#updated-title');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Assert text' }).getByText(/Updated target/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '2. Assert text' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, locator: { label: 'Title' }, expected: { default: '{{greeting}}', locales: { 'fr-CA': 'Avant' } } });
  assert.deepEqual(exportedCase.steps[1], { action: 'assertText', name: 'Assert text', description: 'Test Step', locator: { css: '#updated-title', innerText: 'Updated target' }, expected: { default: 'New' } });
});

test('creates and edits Assert value Steps while preserving settings and handling locales', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true, locale: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'Hello' } }, cases: [{ path: 'cases/example.json' }] };
  const original = { action: 'assertValue', name: 'Assert value', locator: { role: 'heading', name: 'Title' }, expected: { default: 'Before', locales: { 'fr-CA': 'Avant' } }, associatedLabel: { default: 'Name', locales: { 'fr-CA': 'Nom' } }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], soft: true };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Assert value', exact: true }).click();
  assert.deepEqual(await readStepHeadings(page.locator('section[aria-label="Assert value step details"]')), ['Waits Before', 'Locator', 'Expected value', 'Waits After', 'Associated label', 'Locales']);
  await page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Expected value', exact: true }).click();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*Avant/).waitFor();
  await page.locator('#assert-value-expected-0').fill('');
  await page.locator('#assert-value-expected-0').fill('{{greeting}}');
  await page.locator('#assert-value-expected').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Associated label', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*Nom/).waitFor();
  await page.locator('#assert-value-associated-label-0').fill('');
  await page.locator('#assert-value-associated-label-0').fill('{{greeting}}');
  await page.locator('#assert-value-associated-label').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  for (const [kind, target] of [['css', '#title'], ['xpath', '//input[@id="title"]'], ['label', 'Title']]) {
    await page.locator('article').filter({ hasText: '1. Assert value' }).getByRole('link', { name: '1. Assert value', exact: true }).click();
    await openStepPanel(page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(target);
    if (kind === 'xpath') {
      await page.locator('#locator-inner-text').fill('Target text');
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Assert value' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Assert value' }).locator('code[title^="Variable: greeting"]').waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Assert value' }).getByText(/Target text/).waitFor();
    }
  }
  await page.getByRole('link', { name: '1. Assert value', exact: true }).click();
  await openStepPanel(page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#locator-value').fill('#existing');
  await page.locator('#locator-inner-text').fill('Existing target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Assert value', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#assert-value-description').fill('Test Step');
  await page.locator('#assert-value-locator-value').fill('#new-title');
  await page.locator('#assert-value-locator-inner-text').fill('   ');
  await page.locator('#assert-value-locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#assert-value-locator-inner-text').fill('Initial target');
  await page.locator('#assert-value-expected').fill('New');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: '2. Assert value', exact: true }).waitFor();
  await page.getByRole('link', { name: '2. Assert value', exact: true }).click();
  await openStepPanel(page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Initial target');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated target');
  await page.locator('#locator-value').fill('#updated-title');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Assert value' }).getByText(/Updated target/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '2. Assert value' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, locator: { css: '#existing', innerText: 'Existing target' }, expected: { default: '{{greeting}}', locales: { 'fr-CA': 'Avant' } }, associatedLabel: { default: '{{greeting}}', locales: { 'fr-CA': 'Nom' } } });
  assert.deepEqual(exportedCase.steps[1], { action: 'assertValue', name: 'Assert value', description: 'Test Step', locator: { css: '#updated-title', innerText: 'Updated target' }, expected: { default: 'New' } });
});

test('creates and edits Assert HTML Steps while preserving settings and handling locales', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ variables: true, locale: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'Hello' } }, cases: [{ path: 'cases/example.json' }] };
  const original = { action: 'assertHtml', name: 'Assert HTML', locator: { role: 'heading', name: 'Title' }, expected: { default: '<b>Before</b>', locales: { 'fr-CA': '<b>Avant</b>' } }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], soft: true };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Assert HTML', exact: true }).click();
  assert.deepEqual(await readStepHeadings(page.locator('section[aria-label="Assert HTML step details"]')), ['Waits Before', 'Locator', 'Expected HTML', 'Waits After', 'Locales']);
  await page.locator('section[aria-label="Assert HTML step details"]').getByRole('button', { name: 'Expected HTML', exact: true }).click();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*<b>Avant<\/b>/).waitFor();
  await page.locator('#assert-html-expected-0').fill('');
  await page.locator('#assert-html-expected-0').fill('{{greeting}}');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  for (const [kind, target] of [['css', '#title'], ['xpath', '//h1[@id="title"]'], ['label', 'Title']]) {
    await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByRole('link', { name: '1. Assert HTML', exact: true }).click();
    await openStepPanel(page.locator('section[aria-label="Assert HTML step details"]').getByRole('button', { name: 'Locator', exact: true }));
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`#step-choose-${kind}`).evaluate((element) => element.click());
    await page.locator('#locator-value').fill(target);
    if (kind === 'xpath') {
      await page.locator('#locator-inner-text').fill('Target text');
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Assert HTML' }).locator('code[title^="Variable: greeting"]').waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByText(/Target text/).waitFor();
    }
  }
  assert.equal(await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Assert HTML', exact: true }).click();
  await page.locator('#step-choose-css').evaluate((element) => element.click());
  await page.locator('#assert-html-description').fill('Test Step');
  await page.locator('#assert-html-locator-value').fill('#new-title');
  await page.locator('#assert-html-locator-inner-text').fill('   ');
  await page.locator('#assert-html-locator-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#assert-html-locator-inner-text').fill('Initial target');
  await page.locator('#assert-html-expected').fill('<b>New</b>');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: '2. Assert HTML', exact: true }).waitFor();
  await page.getByRole('link', { name: '2. Assert HTML', exact: true }).click();
  await openStepPanel(page.locator('section[aria-label="Assert HTML step details"]').getByRole('button', { name: 'Locator', exact: true }));
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Initial target');
  await page.locator('#locator-inner-text').fill('   ');
  await page.locator('#locator-inner-text').blur();
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#locator-inner-text').fill('Updated target');
  await page.locator('#locator-value').fill('#updated-title');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Assert HTML' }).getByText(/Updated target/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '2. Assert HTML' }).getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, locator: { label: 'Title' }, expected: { default: '{{greeting}}', locales: { 'fr-CA': '<b>Avant</b>' } } });
  assert.deepEqual(exportedCase.steps[1], { action: 'assertHtml', name: 'Assert HTML', description: 'Test Step', locator: { css: '#updated-title', innerText: 'Updated target' }, expected: { default: '<b>New</b>' } });
});

test('hidden settings preserve imported values and can be enabled from a warning', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'fr-CA', timeout: 1234, browser: { headless: false, timeZone: 'UTC', viewport: { width: 900, height: 700 } }, accessibility: { enabled: true } }, variables: { message: { default: 'hello', locales: { 'fr-CA': 'bonjour' } } }, cases: [{ path: 'cases/example.json' }] };
  const testCase = { version: 1, id: 'example', steps: [
    { action: 'type', name: 'Type', description: 'Test Step', locator: { role: 'textbox' }, text: '{{message}}' },
    { action: 'assertText', name: 'Assert text', description: 'Test Step', locator: { role: 'heading' }, expected: { default: 'hello', locales: { 'fr-CA': 'salut' } } },
    { action: 'assertValue', name: 'Assert value', description: 'Test Step', locator: { role: 'textbox' }, expected: { default: 'hello' }, associatedLabel: { default: '{{message}}' } },
  ] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.equal(await page.locator('#plan-locale').count(), 0);
  assert.equal(await page.locator('#plan-browser-card').count(), 0);
  assert.equal(await page.locator('#plan-overrides-card').count(), 0);
  assert.equal(await page.locator('#plan-accessibility-card').count(), 0);
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 0);
  assert.equal(await page.locator('#plan-default-panel').count(), 1);
  const planWarning = page.locator('#plan-details-heading button');
  const warningTitle = await planWarning.getAttribute('title');
  for (const feature of ['Locales', 'Variables', 'Browser settings', 'Overrides', 'Accessibility']) {
    assert.equal(warningTitle.includes(feature), true);
  }
  await openPlanCases(page);
  const caseWarning = page.locator('h3').filter({ has: page.getByRole('link', { name: '1. example' }) }).locator('button');
  assert.equal(await caseWarning.count(), 1);
  assert.equal((await caseWarning.getAttribute('title')).includes('Variables'), true);
  await caseWarning.evaluate((element) => element.click());
  assert.equal(page.url().endsWith('/plan'), true);
  assert.equal(await page.locator('#feature-locale').count(), 1);
  assert.equal(await page.locator('#feature-variables').count(), 1);
  await page.locator('#feature-variables').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-variables').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example' }).first().evaluate((element) => element.click());
  await openCaseSteps(page);
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  assert.equal(await page.getByText('bonjour', { exact: true }).count() > 0, true);
  const typeCard = page.locator('.card').filter({ has: page.getByRole('link', { name: '1. Type', exact: true }) });
  const typeWarnings = typeCard.locator('button[title*="Hidden features in use"]');
  assert.equal(await typeWarnings.count(), 1);
  assert.match(await typeWarnings.getAttribute('title'), /Variables/);
  assert.match(await typeWarnings.getAttribute('title'), /Locales/);
  await page.getByRole('link', { name: '2. Assert text' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/1');
  assert.equal(await page.getByText('salut', { exact: true }).count() > 0, true);
  assert.equal(await page.locator('#assert-text-expected-1').count(), 0);
  await page.goBack();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: '3. Assert value' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/2');
  await page.getByRole('button', { name: 'Associated label', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByText('bonjour', { exact: true }).count() > 0, true);
  assert.equal(await page.locator('[id^="assert-value-label-variable-"]').count(), 0);
  await page.goBack();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Type' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/0');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  assert.equal(await page.getByText('bonjour', { exact: true }).count() > 0, true);
  const warning = page.getByRole('button', { name: 'Feature: Variables' }).last();
  await warning.evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Enabled' }).evaluate((element) => element.click());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('stagehand.editor-features') ?? '{}').variables === true);
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-variables').evaluate((element) => element.click());
  await page.locator('#feature-locale').evaluate((element) => element.click());
  await page.locator('#feature-browser').evaluate((element) => element.click());
  await page.locator('#feature-overrides').evaluate((element) => element.click());
  await page.locator('#feature-accessibility').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.getByText('bonjour', { exact: true }).count() > 0, true);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('stagehand.editor-features') ?? '{}'));
  assert.equal(stored.variables, false);
  assert.equal(stored.locale, true);
  await page.getByRole('link', { name: 'synthetic', exact: true }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  assert.equal(await page.locator('#plan-locale').inputValue(), 'fr-CA');
  assert.equal(await page.locator('#plan-browser-card').count(), 1);
  assert.equal(await page.locator('#plan-overrides-card').count(), 1);
  assert.equal(await page.locator('#plan-accessibility-card').count(), 1);
  await openPlanSection(page, 'overrides');
  assert.equal(await page.locator('#plan-overrides-panel abbr[title="milliseconds"]').count() > 0, true);
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-variables').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 1);
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example' }).first().evaluate((element) => element.click());
  await openCaseSteps(page);
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  assert.equal(await page.locator('#case-browser-card-0').count(), 1);
  assert.equal(await page.locator('#case-overrides-card-0').count(), 1);
  assert.equal(await page.locator('#case-accessibility-card-0').count(), 1);
  await page.getByRole('link', { name: '1. Type' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/0');
  assert.equal(await page.locator('#type-text-0').inputValue(), '{{message}}');
  await page.getByRole('button', { name: 'Overrides', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-overrides').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Overrides', exact: true }).count(), 0);
  assert.equal(await page.locator('#type-text-0').inputValue(), '{{message}}');
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])), plan);
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/example.json'])), testCase);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const afterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('stagehand.editor-features') ?? '{}'));
  assert.equal(afterReload.variables, true);
  assert.equal(afterReload.locale, true);
  assert.equal(afterReload.overrides, false);
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('#feature-variables').isChecked(), true);
  assert.equal(await page.locator('#feature-locale').isChecked(), true);
  assert.equal(await page.locator('#feature-overrides').isChecked(), false);
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  await page.getByRole('button', { name: 'French (Canada)' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Fonctionnalit\u00e9s', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('label[for="feature-accessibility"]').innerText(), 'Accessibilit\u00e9');
});

test('feature settings remain clickable above the backdrop and clean up after closing', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() {
        this.backdrop = document.createElement('div');
        this.backdrop.className = 'modal-backdrop';
        document.body.append(this.backdrop);
        this.element.removeAttribute('aria-hidden');
        this.element.style.display = 'block';
        document.body.classList.add('modal-open');
        this.element.dispatchEvent(new Event('shown.bs.modal'));
      }
      hide() {
        this.backdrop.remove();
        this.element.setAttribute('aria-hidden', 'true');
        this.element.style.display = 'none';
        document.body.classList.remove('modal-open');
        this.element.dispatchEvent(new Event('hidden.bs.modal'));
      }
      dispose() {}
    } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: '.modal { position: fixed; inset: 0; z-index: 1055; } .modal-dialog { position: relative; margin: 3rem auto; width: min(90%, 30rem); background: white; } .modal-backdrop { position: fixed; inset: 0; z-index: 1050; background: rgba(0, 0, 0, .5); }' });
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: 'Features', exact: true }).click();
    assert.equal(await page.locator('.modal-backdrop').count(), 1);
    assert.equal(await page.locator('#features-heading').evaluate((element) => element.closest('.modal')?.parentElement === document.body), true);
    const checkbox = page.locator('#feature-browser');
    const before = await checkbox.isChecked();
    await checkbox.click();
    assert.equal(await checkbox.isChecked(), !before);
    await page.locator('#features-heading').locator('..').getByRole('button', { name: 'Close' }).click();
    assert.equal(await page.locator('.modal-backdrop').count(), 0);
    assert.equal(await page.locator('body').evaluate((element) => element.classList.contains('modal-open')), false);
  }
});

test('authors and opens an empty shared-step group without replacing existing groups', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class {
      show() {}
      hide() {}
      dispose() {}
    } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedStepsDescriptions: { existing: 'Existing group' }, sharedSteps: { existing: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.com' }] }, cases: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.equal(await page.locator('#shared-steps-heading').count(), 0);
  await page.getByRole('button', { name: 'Feature: Shared Steps' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Enabled', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('#shared-steps-heading').count(), 1);
  assert.equal(await page.locator('#plan-sharedSteps-card .badge').textContent(), '1');
  await openPlanSection(page, 'sharedSteps');
  await page.locator('section[aria-labelledby="shared-steps-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.locator('#shared-steps-id').fill('existing');
  await page.locator('#shared-steps-id').blur();
  assert.equal(await page.getByText('This group name is already in use.').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Create', exact: true }).isDisabled(), true);
  await page.locator('#shared-steps-id').fill('sign-in');
  await page.locator('#shared-group-description').fill('Sign in to the application');
  await page.getByRole('button', { name: 'Create', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.querySelector('#plan-sharedSteps-card .badge')?.textContent === '2');
  assert.equal(await page.locator('#plan-sharedSteps-card .badge').textContent(), '2');
  await page.getByRole('link', { name: 'sign-in', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in');
  assert.equal(await page.getByRole('heading', { name: 'sign-in', exact: true }).count(), 1);
  assert.equal(await page.locator('#shared-steps-description').inputValue(), 'Sign in to the application');
  assert.equal(await page.getByRole('button', { name: 'Matching cases', exact: true }).locator('.badge').textContent(), '0');
  await page.getByRole('button', { name: 'Matching cases', exact: true }).click();
  assert.equal(await page.locator('#shared-steps-matching-cases p.visually-hidden').textContent(), 'No cases reference this shared step group.');
  assert.equal(await page.getByRole('button', { name: 'Steps', exact: true }).locator('.badge').textContent(), '0');
  assert.equal(await page.locator('#shared-steps-count').textContent(), 'No steps');
  assert.equal(await page.locator('#shared-steps-list p.visually-hidden').filter({ hasText: 'No steps have been defined for this shared step group.' }).count(), 1);
  await page.locator('#shared-steps-description').fill('   ');
  await page.locator('#shared-steps-description').blur();
  await page.getByText('Enter a description.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#shared-steps-description').fill('Sign in before testing');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Steps', exact: true }).getAttribute('aria-expanded'), 'true');
  await page.locator('#case-references-heading').locator('..').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Navigate', exact: true }).evaluate((element) => element.click());
  await page.locator('#navigate-description').fill('Test Step');
  await page.locator('#navigate-url').fill('example.com');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.querySelector('#shared-steps-count')?.textContent === '1 step');
  assert.equal(await page.getByRole('button', { name: 'Steps', exact: true }).locator('.badge').textContent(), '1');
  await page.getByRole('link', { name: '1. Navigate', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  assert.equal(await page.getByRole('heading', { name: '1. Navigate', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Navigate URL', exact: true }).click();
  await page.locator('#type-text-0').fill('example.org');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.body.textContent?.includes('Changes applied'));
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await openStepPanel(page.getByRole('button', { name: 'Waits After', exact: true }));
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('heading', { name: 'Wait for...', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Delay', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('label[for="wait-delay"] abbr[title="milliseconds"]').count(), 1);
  assert.equal(await page.locator('#wait-delay').locator('..').locator('.form-text').count(), 0);
  await page.locator('#wait-delay').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Waits Before', exact: true }).locator('.badge').textContent(), '1');
  assert.equal(await page.locator('#click-before-waits-count').textContent(), '1 wait');
  await page.getByRole('link', { name: '1. Wait for delay', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0/wait/before/0');
  assert.equal(await page.locator('#before-wait-0-description').locator('xpath=ancestor::article[contains(concat(" ", normalize-space(@class), " "), " card ")]').count(), 0);
  assert.equal(await page.locator('label[for="before-wait-0-description"]').textContent(), 'Description');
  await page.locator('#before-wait-0-description').fill('Delay context');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  await page.getByRole('heading', { name: '1. Navigate', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Waits Before', exact: true }).getAttribute('aria-expanded'), 'true');
  assert.equal(await page.getByRole('button', { name: 'Waits After', exact: true }).getAttribute('aria-expanded'), 'true');
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Role Locator', exact: true }).evaluate((element) => element.click());
  await page.locator('#wait-locator-role').fill('button');
  await page.locator('#wait-locator-name').fill('Continue');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-locator-role').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Waits Before', exact: true }).locator('.badge').textContent(), '2');
  assert.equal(await page.locator('#click-before-waits-count').textContent(), '2 waits');
  await page.getByRole('link', { name: '2. Wait for Role Locator', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0/wait/before/1');
  await page.locator('#before-wait-1-description').fill('Locator context');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Page state', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('label[for="wait-state"]').textContent(), 'State');
  assert.equal(await page.locator('label[for="wait-timeout"] abbr[title="milliseconds"]').count(), 1);
  await page.locator('#wait-state').selectOption('networkidle');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-state').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '3. Wait for page state', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0/wait/before/2');
  await page.locator('#before-wait-2-description').fill('Page context');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in');
  await page.getByRole('heading', { name: 'sign-in', exact: true }).waitFor();
  assert.equal(await page.getByText('https://example.org', { exact: true }).count() > 0, true, await page.locator('main').innerText());
  await page.getByRole('button', { name: 'Clone', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Yes', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('link', { name: '2. Navigate', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Promote', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Remove', exact: true }).last().evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Remove', exact: true }).last().evaluate((element) => element.click());
  await page.getByRole('link', { name: '2. Navigate', exact: true }).waitFor({ state: 'detached' });
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  assert.equal(await page.getByRole('link', { name: 'existing', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedSteps, { ...plan.sharedSteps, 'sign-in': [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.org', before: [{ delay: 1, description: 'Delay context' }, { waitFor: { role: 'button', name: 'Continue' }, timeout: 1000, description: 'Locator context' }, { waitForState: 'networkidle', timeout: 1000, description: 'Page context' }] }] });
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedStepsDescriptions, { existing: 'Existing group', 'sign-in': 'Sign in before testing' });
});

test('preserves and edits mixed wait types and their original positions', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'case.json' }] };
  const step = { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test', before: [{ waitFor: { label: 'Ready' } }, { delay: 100 }, { waitFor: { label: 'Continue' } }], after: [{ waitFor: { label: 'Done' } }] };
  const caseFile = { version: 1, id: 'example', steps: [step] };
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'waits.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  const summaryCard = page.locator('article').filter({ has: page.getByRole('link', { name: '1. Navigate', exact: true }) });
  assert.deepEqual(await summaryCard.locator('section[aria-label="Waits Before"] li').allTextContents(), ['Wait for Label Locator: Ready', 'Wait for delay: 100 ms', 'Wait for Label Locator: Continue']);
  assert.deepEqual(await summaryCard.locator('section[aria-label="Waits After"] li').allTextContents(), ['Wait for Label Locator: Done']);
  assert.equal(await summaryCard.locator(':scope > .card-body').count(), 4);
  assert.equal(await summaryCard.locator(':scope > .card-body').nth(1).locator('section[aria-label="Waits Before"]').count(), 1);
  assert.equal(await summaryCard.locator(':scope > .card-body').nth(2).getByText('https://example.test', { exact: true }).count(), 1);
  assert.equal(await summaryCard.locator(':scope > .card-body').nth(3).locator('section[aria-label="Waits After"]').count(), 1);
  assert.equal(await summaryCard.locator('section[aria-label="Waits Before"] > p').textContent(), 'Waits Before');
  assert.equal(await summaryCard.locator('section[aria-label="Waits After"] > p').textContent(), 'Waits After');
  await page.getByRole('link', { name: '1. Navigate', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  const before = page.locator('section[aria-labelledby="before-waits-heading"]');
  await before.getByRole('link', { name: '1. Wait for Label Locator', exact: true }).waitFor();
  await before.getByRole('link', { name: '3. Wait for Label Locator', exact: true }).waitFor();
  await before.getByRole('link', { name: '2. Wait for delay', exact: true }).click();
  await page.waitForURL('**/wait/before/1');
  await page.locator('#before-wait-1-delay').fill('250');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  const delayCard = before.getByRole('article').filter({ has: page.getByRole('link', { name: '2. Wait for delay', exact: true }) });
  await delayCard.getByRole('button', { name: 'Promote', exact: true }).click();
  await before.getByRole('link', { name: '1. Wait for delay', exact: true }).waitFor();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Page state', exact: true }).click();
  await page.locator('#wait-state').selectOption('networkidle');
  await page.locator('#wait-state').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '4. Wait for page state', exact: true }).waitFor();
  let savedWaits;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    savedWaits = await page.evaluate(async () => {
      const request = indexedDB.open('stagehand-editor-recovery');
      const database = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const read = database.transaction('drafts').objectStore('drafts').get('active-plan');
      const record = await new Promise((resolve, reject) => { read.onsuccess = () => resolve(read.result); read.onerror = () => reject(read.error); });
      database.close();
      return record?.draft?.cases?.['case.json']?.steps?.[0]?.before;
    });
    if (savedWaits?.length === 4 && savedWaits[3]?.waitForState === 'networkidle') break;
    await page.waitForTimeout(100);
  }
  assert.equal(savedWaits?.length, 4, 'All four Before waits should be saved before recovery');
  assert.equal(savedWaits[3]?.waitForState, 'networkidle');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await before.getByRole('link', { name: '4. Wait for page state', exact: true }).waitFor();
  const stateCard = before.getByRole('article').filter({ has: page.getByRole('link', { name: '4. Wait for page state', exact: true }) });
  await stateCard.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).last().click();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'CSS Locator', exact: true }).locator('abbr[title="Cascading Style Sheets"]').count(), 1);
  await page.getByRole('button', { name: 'CSS Locator', exact: true }).click();
  assert.equal(await page.locator('label[for="wait-locator-css"] abbr[title="Cascading Style Sheets"]').count(), 1);
  assert.equal(await page.locator('label[for="wait-timeout"] abbr[title="milliseconds"]').count(), 1);
  await page.locator('#wait-locator-css').fill('#ready');
  await page.locator('#wait-locator-inner-text').fill('Ready');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-locator-css').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '4. Wait for CSS Locator', exact: true }).click();
  await page.waitForURL('**/wait/before/3');
  assert.equal(await page.getByRole('heading', { name: '4. Wait for CSS Locator', exact: true }).locator('abbr[title="Cascading Style Sheets"]').count(), 1);
  assert.equal(await page.locator('nav[aria-label="Breadcrumb"] abbr[title="Cascading Style Sheets"]').count(), 1);
  assert.equal(await page.locator('#before-wait-3-description').isVisible(), true);
  await page.locator('#before-wait-3-css').fill('#finished');
  assert.equal(await page.locator('#before-wait-3-inner-text').inputValue(), 'Ready');
  await page.locator('#before-wait-3-inner-text').fill('   ');
  await page.locator('#before-wait-3-inner-text').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#before-wait-3-inner-text').fill('Finished');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await before.getByText('#finished', { exact: true }).waitFor();
  await before.getByText('Finished', { exact: true }).waitFor();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'XPath Locator', exact: true }).click();
  await page.locator('#wait-locator-xpath').focus();
  await page.locator('#wait-locator-xpath').blur();
  await page.getByText('Enter an XPath selector.', { exact: true }).waitFor();
  await page.locator('#wait-locator-xpath').fill('//button');
  await page.locator('#wait-locator-inner-text').fill('Continue');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-locator-xpath').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '5. Wait for XPath Locator', exact: true }).click();
  await page.waitForURL('**/wait/before/4');
  await page.locator('#before-wait-4-xpath').fill('//button[@id="done"]');
  assert.equal(await page.locator('#before-wait-4-inner-text').inputValue(), 'Continue');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await before.getByText('//button[@id="done"]', { exact: true }).waitFor();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Label Locator', exact: true }).click();
  await page.locator('#wait-locator-label').focus();
  await page.locator('#wait-locator-label').blur();
  await page.getByText('Enter a label.', { exact: true }).waitFor();
  await page.locator('#wait-locator-label').fill('Booking date');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-locator-label').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '6. Wait for Label Locator', exact: true }).click();
  await page.waitForURL('**/wait/before/5');
  await page.locator('#before-wait-5-label').fill('Start date');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await before.getByText('Start date', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['case.json']));
  assert.deepEqual(exportedCase.steps[0], { ...step, before: [{ delay: 250 }, { waitFor: { label: 'Ready' } }, { waitFor: { label: 'Continue' } }, { waitFor: { css: '#finished', innerText: 'Finished' }, timeout: 1000 }, { waitFor: { xpath: '//button[@id="done"]', innerText: 'Continue' }, timeout: 1000 }, { waitFor: { label: 'Start date' }, timeout: 1000 }] });
  assert.deepEqual(errors, []);
});

test('preserves conditioned step locators and displays conditioned waits', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ locale: true, variables: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'Continue', locales: { 'fr-CA': 'Continuer' } }, selector: { default: 'one', locales: { 'fr-CA': 'deux' } } }, cases: [{ path: 'case.json' }] };
  const steps = [{ action: 'click', name: 'Click', description: 'Test Step', locator: { css: '.item-{{selector}}', innerText: 'Ready {{greeting}}' } }, { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test', before: [{ waitFor: { xpath: '//button', innerText: '{{greeting}}' } }] }];
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'condition.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  const card = page.locator('article').filter({ has: page.getByRole('link', { name: '1. Click', exact: true }) });
  assert.equal(await card.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await card.getByRole('link', { name: '1. Click', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Locator', exact: true }));
  await page.getByText('CSS selector: .item-one', { exact: true }).waitFor();
  await page.getByText('Inner text: Ready Continue', { exact: true }).waitFor();
  await page.locator('button.dropdown-item').filter({ hasText: /^fr-CA$/ }).evaluate((element) => element.click());
  await page.getByText('CSS selector: .item-deux', { exact: true }).waitFor();
  await page.getByText('Inner text: Ready Continuer', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator(`#step-choose-css`).evaluate((element) => element.click());
  assert.equal(await page.locator('#locator-inner-text').inputValue(), 'Ready {{greeting}}');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: '2. Navigate', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  await page.getByRole('link', { name: '1. Wait for XPath Locator', exact: true }).waitFor();
  await page.getByText('Continuer', { exact: true }).waitFor();
  await page.locator('button.dropdown-item').filter({ hasText: /^en-CA$/ }).evaluate((element) => element.click());
  await page.getByText('Continue', { exact: true }).waitFor();
  assert.equal(await page.getByText('{{greeting}}', { exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['case.json'])).steps, steps);
});

test('authors and recovers a clock-time wait with its settings', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'case.json' }] };
  const caseFile = { version: 1, id: 'example', steps: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'clock.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Navigate', exact: true }).click();
  await openStepPanel(page.getByRole('button', { name: 'Waits Before', exact: true }));
  const before = page.locator('section[aria-labelledby="before-waits-heading"]');
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Clock time', exact: true }).click();
  await page.locator('#new-clock-wait-time').fill('09:30');
  await page.locator('#new-clock-wait-zone').focus();
  await page.locator('#new-clock-wait-zone').selectOption('plan');
  await page.locator('#new-clock-wait-zone').blur();
  await page.getByText("Configure a time zone in the Plan's Browser settings before using it here.").waitFor({ state: 'visible' });
  assert.equal(await page.locator('#new-clock-wait-time').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).isDisabled(), true);
  await page.locator('#new-clock-wait-zone').selectOption('local');
  await page.locator('#new-clock-wait-past').selectOption('nextDay');
  await page.locator('#new-clock-wait-time').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '1. Wait for clock time', exact: true }).click();
  await page.waitForURL('**/wait/before/0');
  await page.locator('#before-wait-0-time').fill('10:15');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  let savedWait;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    savedWait = await page.evaluate(async () => {
      const request = indexedDB.open('stagehand-editor-recovery');
      const database = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const read = database.transaction('drafts').objectStore('drafts').get('active-plan');
      const record = await new Promise((resolve, reject) => { read.onsuccess = () => resolve(read.result); read.onerror = () => reject(read.error); });
      database.close();
      return record?.draft?.cases?.['case.json']?.steps?.[0]?.before?.[0];
    });
    if (savedWait?.waitUntil === '10:15' && savedWait?.past === 'nextDay') break;
    await page.waitForTimeout(100);
  }
  assert.equal(savedWait?.waitUntil, '10:15', 'The edited clock time should be saved before recovery');
  assert.equal(savedWait?.past, 'nextDay', 'The past-time setting should be saved before recovery');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  assert.equal(await page.locator('#before-wait-0-time').inputValue(), '10:15');
  assert.equal(await page.locator('#before-wait-0-past').inputValue(), 'nextDay');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['case.json']));
  assert.deepEqual(exportedCase.steps[0].before, [{ waitUntil: '10:15', timeZone: 'local', past: 'nextDay' }]);
  assert.deepEqual(errors, []);
});

test('extracts consecutive Case Steps into a shared group', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') await route.continue();
    else await route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ sharedSteps: true }));
    const replaceIcons = () => {
      for (const icon of document.querySelectorAll('.step-card-action-icon i, .step-card-pattern-icon i')) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', icon.getAttribute('class') ?? '');
        icon.replaceWith(svg);
      }
    };
    new MutationObserver(replaceIcons).observe(document, { childList: true, subtree: true });
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedSteps: { existing: [] }, sharedStepsDescriptions: { existing: 'Existing group' }, cases: [{ path: 'case.json' }] };
  const steps = [
    { action: 'click', name: 'First', description: 'First step', locator: { role: 'button' }, before: [{ delay: 100 }] },
    { action: 'navigate', name: 'Second', description: 'Second step', protocol: 'https://', url: 'example.test' },
    { action: 'click', name: 'Private', description: 'Private variable', locator: { role: 'button' }, variables: { item: { default: 'test' } } },
    { action: 'sharedSteps', name: 'Existing', description: 'Existing reference', id: 'existing' },
  ];
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'extract.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.locator('.step-card-action-icon svg.fa-arrow-pointer').first().waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Bulk Selection', exact: true }).click();
  const firstCard = page.locator('article').filter({ has: page.locator('#extract-step-0') });
  const privateCard = page.locator('article').filter({ has: page.locator('#extract-step-2') });
  assert.equal(await firstCard.locator('#extract-step-0').count(), 1);
  assert.equal(await privateCard.locator('#extract-step-2').count(), 1);
  assert.equal(await firstCard.locator('.card-header .fa-square').count(), 1);
  assert.equal(await privateCard.locator('.card-header .fa-square').count(), 1);
  assert.equal(await page.locator('#extract-step-2').isDisabled(), false);
  assert.equal(await page.locator('#extract-step-3').isDisabled(), false);
  await firstCard.scrollIntoViewIfNeeded();
  const firstBounds = await firstCard.boundingBox();
  assert.ok(firstBounds);
  await page.mouse.click(firstBounds.x + firstBounds.width / 2, firstBounds.y + firstBounds.height / 2);
  assert.equal(await firstCard.locator('#extract-step-0').isChecked(), true);
  assert.equal(await firstCard.locator('.card-header .fa-square-check').count(), 1);
  await page.locator('label[for="extract-step-2"]').click();
  await page.locator('label[for="extract-step-3"]').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  let deletionDialog = page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class, "modal-content")]');
  await deletionDialog.getByText('Delete the 3 selected Steps?', { exact: true }).waitFor();
  await deletionDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#extract-step-0').isChecked(), true);
  const convert = page.getByRole('button', { name: 'Convert to Shared Step', exact: true });
  assert.equal(await convert.evaluate((element) => element.classList.contains('btn-warning')), true);
  await convert.click();
  const issues = page.locator('#bundle-issues-heading').locator('xpath=ancestor::div[contains(@class, "modal-content")]');
  await issues.getByText('Select consecutive Steps to preserve their execution order.', { exact: true }).waitFor();
  await issues.getByText('A shared group cannot contain a Shared Steps reference.', { exact: true }).waitFor();
  await issues.getByText('Steps with their own variable definitions cannot be moved into a shared group.', { exact: true }).waitFor();
  await issues.getByRole('button', { name: 'Close', exact: true }).last().click();
  assert.equal(await page.locator('#extract-step-2').isChecked(), true);
  assert.equal(await page.locator('#extract-step-3').isChecked(), true);
  await page.locator('label[for="extract-step-2"]').click();
  await page.locator('label[for="extract-step-3"]').click();
  await page.locator('label[for="extract-step-1"]').click();
  assert.equal(await convert.evaluate((element) => element.classList.contains('btn-warning')), false);
  await convert.click();
  const dialog = page.locator('#extract-shared-heading').locator('xpath=ancestor::form');
  assert.equal(await dialog.getByRole('button', { name: 'Create', exact: true }).isDisabled(), true);
  await page.locator('#extract-group-id').fill('existing');
  await page.locator('#extract-group-id').blur();
  assert.equal(await page.locator('#extract-group-id-error').isVisible(), true);
  await page.locator('#extract-group-id').fill('new-group');
  await page.locator('#extract-group-description').fill('New group');
  await page.locator('#extract-reference-name').fill('New reference');
  await page.locator('#extract-reference-description').fill('Run grouped steps');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('link', { name: '1. New reference', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedPlan = JSON.parse(strFromU8(exported['plan.json']));
  const exportedCase = JSON.parse(strFromU8(exported['case.json']));
  assert.deepEqual(exportedPlan.sharedSteps['new-group'], steps.slice(0, 2));
  assert.equal(exportedPlan.sharedStepsDescriptions['new-group'], 'New group');
  assert.deepEqual(exportedCase.steps, [{ action: 'sharedSteps', id: 'new-group', name: 'New reference', description: 'Run grouped steps' }, ...steps.slice(2)]);
  await openPlanSection(page, 'sharedSteps');
  await page.getByRole('link', { name: 'new-group', exact: true }).click();
  await page.waitForURL('**/plan/shared-steps/new-group');
  await openStepPanel(page.getByRole('button', { name: 'Steps', exact: true }));
  await page.getByRole('link', { name: '1. First', exact: true }).waitFor();
  await page.getByRole('link', { name: '2. Second', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await openCaseSteps(page);
  await page.getByRole('button', { name: 'Bulk Selection', exact: true }).click();
  await page.locator('label[for="extract-step-0"]').click();
  await page.locator('label[for="extract-step-2"]').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  deletionDialog = page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class, "modal-content")]');
  await deletionDialog.getByText('Delete the 2 selected Steps?', { exact: true }).waitFor();
  await deletionDialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('link', { name: '1. Private', exact: true }).waitFor();
  assert.equal(await page.getByRole('link', { name: '2. Existing', exact: true }).count(), 0);
  assert.deepEqual(errors, []);
});

test('adds and manages Case references to shared groups without modifying the definitions', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ sharedSteps: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { message: { default: 'plan value' } }, sharedStepsDescriptions: { empty: 'Empty group', login: 'Sign in', logout: 'Sign out' }, sharedSteps: { empty: [], login: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.com' }, { action: 'type', name: 'Type', description: 'Test Step', locator: { role: 'textbox' }, text: '{{message}}' }], logout: [{ action: 'click', name: 'Click', description: 'Test Step', locator: { role: 'button', name: 'Sign out' } }] }, cases: [{ path: 'cases/example.json' }] };
  const caseDraft = { version: 1, id: 'example', variables: { message: { default: 'case value' } }, steps: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(caseDraft)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  const loginCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'login', exact: true }) });
  const logoutCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'logout', exact: true }) });
  const emptyCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'empty', exact: true }) });
  await openPlanCases(page);
  const caseCard = page.locator('article').filter({ has: page.getByRole('link', { name: '1. example', exact: true }) });
  assert.ok(await emptyCard.locator('.step-card-pattern i.fa-empty-set').count() > 0);
  assert.ok(await caseCard.locator('.step-card-pattern i.fa-empty-set').count() > 0);
  assert.ok(await loginCard.locator('.step-card-pattern i.fa-location-arrow').count() > 0);
  assert.ok(await loginCard.locator('.step-card-pattern i.fa-keyboard').count() > 0);
  assert.ok(await logoutCard.locator('.step-card-pattern i.fa-arrow-pointer').count() > 0);
  assert.equal(await loginCard.locator('.card-header a.text-reset.stretched-link').count(), 1);
  assert.equal((await loginCard.locator('.card-body').first().textContent()).trim(), 'Sign in');
  assert.deepEqual(await loginCard.locator('ul > li').allTextContents(), ['Navigate', 'Type']);
  assert.equal(await loginCard.locator('.card-footer').getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await loginCard.locator('.card-body').first().click();
  await page.waitForURL('**/plan/shared-steps/login');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example' }).first().evaluate((element) => element.click());
  await openCaseSteps(page);
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.locator('#case-references-heading').locator('..').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#shared-reference-id').selectOption('login');
  await page.locator('#shared-reference-description').fill('Test Step');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).waitFor();
  assert.equal((await page.locator('#case-steps-card-0 .badge').textContent()).trim(), '1 (2)');
  assert.equal(await page.locator('#case-steps-count-0').textContent(), '1 step; 2 expanded steps');
  const referenceCard = page.getByRole('article').filter({ has: page.getByRole('link', { name: '1. Shared Steps', exact: true }) });
  assert.equal(await referenceCard.locator('.card-header a.text-reset.stretched-link').count(), 1);
  assert.equal((await referenceCard.locator('.card-body').first().textContent()).trim(), 'Test Step');
  assert.ok(await referenceCard.locator('.step-card-pattern i').count() > 0);
  assert.equal(await referenceCard.locator('.card-footer').getByRole('button', { name: 'Clone', exact: true }).count(), 1);
  assert.deepEqual(await referenceCard.locator('ul > li').allTextContents(), ['Navigate', 'Type']);
  assert.equal(await referenceCard.getByText('login', { exact: true }).count(), 0);
  assert.equal(await referenceCard.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await referenceCard.locator('.card-body').first().click();
  await page.waitForURL('**/plan/card/0/step/0');
  await page.locator('#shared-reference-page-id').selectOption('empty');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await openCaseSteps(page);
  await referenceCard.getByText('No steps', { exact: true }).waitFor();
  assert.equal(await referenceCard.getByText('empty', { exact: true }).count(), 0);
  await referenceCard.getByRole('link', { name: '1. Shared Steps', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-reference-page-id').selectOption('logout');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await openCaseSteps(page);
  const updatedReference = referenceCard;
  await updatedReference.locator('ul > li').getByText('Click', { exact: true }).waitFor();
  assert.equal(await updatedReference.getByText('logout', { exact: true }).count(), 0);
  assert.equal((await page.locator('#case-steps-card-0 .badge').textContent()).trim(), '1 (1)');
  assert.equal(await page.locator('#case-steps-count-0').textContent(), '1 step; 1 expanded step');
  await updatedReference.getByRole('link', { name: '1. Shared Steps', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/0');
  const preview = page.locator('section[aria-label="Case details"]');
  assert.equal(await preview.getByText('1. Click', { exact: true }).count(), 1);
  assert.equal(await preview.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  assert.equal(await preview.getByRole('link', { name: '1. Click', exact: true }).count(), 0);
  await page.locator('#shared-reference-page-id').selectOption('login');
  assert.equal(await preview.getByText('1. Navigate', { exact: true }).count(), 1);
  assert.equal(await preview.getByText('case value', { exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.locator('#step-description').fill('Reference description');
  await page.getByRole('button', { name: 'Apply step details', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.body.textContent?.includes('Changes applied'));
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).waitFor();
  await referenceCard.getByRole('link', { name: '1. Shared Steps', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-reference-page-id').selectOption('logout');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await openCaseSteps(page);
  await referenceCard.locator('ul > li').getByText('Click', { exact: true }).waitFor();
  await referenceCard.getByRole('link', { name: '1. Shared Steps', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-reference-page-id').selectOption('login');
  assert.equal(await page.locator('#step-description').inputValue(), 'Reference description');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await openCaseSteps(page);
  await referenceCard.locator('ul > li').getByText('Navigate', { exact: true }).waitFor();
  await referenceCard.getByRole('button', { name: 'Clone', exact: true }).evaluate((element) => element.click());
  assert.match(page.url(), /\/plan\/card\/0$/);
  await page.getByRole('button', { name: 'Yes', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '2. Shared Steps', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Promote', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Remove', exact: true }).last().evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Remove', exact: true }).last().evaluate((element) => element.click());
  await page.getByRole('link', { name: '2. Shared Steps', exact: true }).waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-sharedSteps').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Feature: Shared Steps' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Enabled', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedSteps, plan.sharedSteps);
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/example.json'])).steps, [{ action: 'sharedSteps', name: 'Shared Steps', id: 'login', description: 'Reference description' }]);
  await page.getByRole('link', { name: 'synthetic', exact: true }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  await page.getByRole('link', { name: 'login', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/login');
  await page.locator('#case-references-heading').locator('..').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Shared Steps', exact: true }).count(), 0);
  assert.deepEqual(errors, []);
});

test('identifies and repairs a missing shared group in a recovered draft', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ sharedSteps: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('stagehand-editor-recovery', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('drafts', { keyPath: 'key' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('drafts', 'readwrite');
      transaction.objectStore('drafts').put({
        key: 'active-plan', formatVersion: 1, revision: 1, savedAt: '2026-01-01T00:00:00.000Z',
        draft: {
          plan: { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedSteps: { login: [], logout: [] }, cases: [{ path: 'cases/example.json' }] },
          cases: { 'cases/example.json': { version: 1, id: 'example', steps: [{ action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'missing' }] } },
        },
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  await openPlanCases(page);
  const caseCard = page.locator('article').filter({ has: page.getByRole('link', { name: '1. example' }) });
  await page.getByRole('alert').getByText('1 case needs attention.', { exact: true }).waitFor();
  assert.equal(await caseCard.evaluate((element) => element.classList.contains('border-danger')), true);
  await openPlanSection(page, 'sharedSteps');
  await page.getByRole('alert').getByText('2 shared steps need attention.', { exact: true }).waitFor();
  const groupCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'login', exact: true }) });
  assert.equal(await groupCard.evaluate((element) => element.classList.contains('border-danger')), true);
  await groupCard.getByRole('link', { name: 'login', exact: true }).click();
  await page.locator('#shared-steps-description').fill('Sign in');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  await page.getByRole('alert').getByText('1 shared step needs attention.', { exact: true }).waitFor();
  assert.equal(await groupCard.evaluate((element) => element.classList.contains('border-danger')), false);
  const logoutCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'logout', exact: true }) });
  assert.equal(await logoutCard.evaluate((element) => element.classList.contains('border-danger')), true);
  await logoutCard.getByRole('link', { name: 'logout', exact: true }).click();
  await page.locator('#shared-steps-description').fill('Sign out');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  assert.equal(await page.getByText('1 shared step needs attention.', { exact: true }).count(), 0);
  assert.equal(await logoutCard.evaluate((element) => element.classList.contains('border-danger')), false);
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. example' }).evaluate((element) => element.click());
  await openCaseSteps(page);
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByText('Shared group "missing" is unavailable. Choose an existing group.').waitFor();
  assert.equal((await page.locator('#case-steps-card-0 .badge').textContent()).trim(), '1 (?)');
  assert.match(await page.locator('#case-steps-count-0').textContent(), /Expanded step count unavailable/);
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).click();
  await page.locator('#shared-reference-page-id').selectOption('login');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await openCaseSteps(page);
  await page.getByText('Shared group "missing" is unavailable. Choose an existing group.').waitFor({ state: 'detached' });
  assert.equal((await page.locator('#case-steps-card-0 .badge').textContent()).trim(), '1 (0)');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  assert.equal(await page.getByText('1 case needs attention.', { exact: true }).count(), 0);
  assert.equal(await caseCard.evaluate((element) => element.classList.contains('border-danger')), false);
});

test('authors shared checkpoints, preserves Case references, and protects group rename and removal', async (t) => {
  const server = await createServer({ configFile: 'vite.config.ts', server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  await server.listen();
  t.after(async () => server.close());
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('stagehand.editor-features', JSON.stringify({ sharedSteps: true }));
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedStepsDescriptions: { login: 'Sign in', unused: 'Unused group' }, sharedSteps: { login: [{ action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'https://', url: 'example.com' }], unused: [] }, cases: [{ path: 'cases/one.json' }, { path: 'cases/two.json' }] };
  const first = { version: 1, id: 'one', name: 'one', description: 'First Case description', steps: [{ action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'login' }] };
  const second = { version: 1, id: 'two', steps: [{ action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'login' }, { action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'login' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/one.json': strToU8(JSON.stringify(first)), 'cases/two.json': strToU8(JSON.stringify(second)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  const card = (name) => page.locator('article').filter({ has: page.getByRole('link', { name, exact: true }) });
  await openPlanCases(page);
  const firstCaseCard = card('1. one');
  assert.equal(await firstCaseCard.locator('.card-header a.text-reset.stretched-link').count(), 1);
  assert.equal((await firstCaseCard.locator('.card-body').first().textContent()).trim(), 'First Case description');
  assert.match(await firstCaseCard.locator('.card-body > ul > li').first().innerText(), /^Shared Steps/);
  assert.deepEqual(await firstCaseCard.locator('.card-body > ul > li > ul > li').allTextContents(), ['Navigate']);
  assert.ok(await firstCaseCard.locator('.step-card-pattern i').count() > 0);
  assert.equal(await firstCaseCard.locator('.card-footer').getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await firstCaseCard.locator('.card-body').first().click();
  await page.waitForURL('**/plan/card/0');
  const referencePath = page.locator('#case-reference-path-0');
  await referencePath.fill('cases/two.json');
  await referencePath.blur();
  await page.getByText('A case reference with this path already exists.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await referencePath.fill('cases/renamed.json');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#case-default-panel button')?.disabled === true);
  await referencePath.fill('cases/one.json');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#case-default-panel button')?.disabled === true);
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  await page.getByRole('link', { name: 'login', exact: true }).click();
  await page.waitForURL('**/plan/shared-steps/login');
  const matches = page.getByRole('button', { name: 'Matching cases', exact: true });
  assert.equal(await matches.locator('.badge').textContent(), '2');
  assert.equal(await page.locator('#shared-steps-matching-cases-count').textContent(), '2 matching cases');
  await matches.click();
  const matchingCases = page.locator('#shared-steps-matching-cases');
  assert.equal(await matchingCases.locator('article').count(), 2);
  await matchingCases.getByRole('link', { name: '2. two', exact: true }).click();
  await page.waitForURL('**/plan/card/1');
  await page.goBack();
  await page.waitForURL('**/plan/shared-steps/login');
  const steps = page.locator('section[aria-label="Case details"]');
  await steps.getByRole('button', { name: 'Add', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Shared Steps', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Retry checkpoint', exact: true }).click();
  await page.locator('#checkpoint-description').fill('Shared checkpoint');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const checkpoint = steps.locator('article').filter({ hasText: '2. Retry checkpoint' });
  await checkpoint.waitFor();
  assert.equal(await checkpoint.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await checkpoint.getByRole('link', { name: '2. Retry checkpoint', exact: true }).click();
  await page.waitForURL('**/plan/shared-steps/login/step/1');
  await page.locator('#step-description').fill('Shared checkpoint description');
  await page.getByRole('button', { name: 'Apply step details', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/shared-steps/login');
  await steps.locator('article').nth(1).waitFor();
  assert.deepEqual(errors, []);
  assert.equal(await steps.locator('article').count(), 2, await page.locator('body').innerText());
  await checkpoint.getByRole('button', { name: 'Clone', exact: true }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await steps.getByText('3. Retry checkpoint', { exact: true }).waitFor();
  await steps.locator('article').filter({ hasText: '3. Retry checkpoint' }).getByRole('button', { name: 'Promote' }).click();
  await steps.locator('article').filter({ hasText: '2. Retry checkpoint' }).getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).last().click();
  await steps.getByText('3. Retry checkpoint', { exact: true }).waitFor({ state: 'detached' });
  plan.sharedSteps.login.push({ action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'Shared checkpoint description' });
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanCases(page);
  await page.getByRole('link', { name: '1. one', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).click();
  await page.waitForURL('**/plan/card/0/step/0');
  await page.getByText('2. Retry checkpoint', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await openCaseSteps(page);
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  await card('login').getByRole('button', { name: 'Remove', exact: true }).evaluate((element) => element.click());
  await page.getByText('cases/one.json: /steps/0/id', { exact: true }).waitFor();
  await page.getByText('cases/two.json: /steps/1/id', { exact: true }).waitFor();
  await page.locator('#bundle-issues-heading').locator('..').getByRole('button', { name: 'Close' }).evaluate((element) => element.click());
  await card('login').getByRole('link', { name: 'login', exact: true }).click();
  await page.waitForURL('**/plan/shared-steps/login');
  await page.locator('#shared-steps-name').fill('unused');
  await page.locator('#shared-steps-name').blur();
  assert.equal(await page.getByText('This group name is already in use.').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#shared-steps-name').fill('sign-in');
  await page.locator('#shared-steps-description').fill('Updated sign-in group');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.waitForURL('**/plan/shared-steps/sign-in');
  assert.equal(await page.locator('#shared-steps-description').inputValue(), 'Updated sign-in group');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  await card('sign-in').waitFor();
  assert.equal(page.url().endsWith('/plan'), true);
  await card('unused').getByRole('button', { name: 'Remove', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Cancel', exact: true }).last().evaluate((element) => element.click());
  await page.locator('#confirmation-heading').waitFor({ state: 'detached' });
  assert.equal(await card('unused').count(), 1);
  await card('unused').getByRole('button', { name: 'Remove', exact: true }).evaluate((element) => element.click());
  await page.locator('#confirmation-heading').locator('xpath=ancestor::div[contains(@class,"modal-content")]').getByRole('button', { name: 'Remove', exact: true }).evaluate((element) => element.click());
  await card('unused').waitFor({ state: 'detached' });
  let savedGroup;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    savedGroup = await page.evaluate(async () => {
      const request = indexedDB.open('stagehand-editor-recovery');
      const database = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const read = database.transaction('drafts').objectStore('drafts').get('active-plan');
      const record = await new Promise((resolve, reject) => {
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      database.close();
      return record?.draft?.plan?.sharedSteps;
    });
    if (savedGroup?.['sign-in']?.[1]?.action === 'retryCheckpoint' && savedGroup?.unused === undefined) {
      break;
    }
    await page.waitForTimeout(100);
  }
  assert.equal(savedGroup?.['sign-in']?.[1]?.action, 'retryCheckpoint');
  assert.equal(savedGroup?.unused, undefined);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  await openPlanSection(page, 'sharedSteps');
  await card('sign-in').waitFor();
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedSteps, { 'sign-in': plan.sharedSteps.login });
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/one.json'])).steps, [{ action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'sign-in' }]);
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/two.json'])).steps, [{ action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'sign-in' }, { action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'sign-in' }]);
});


