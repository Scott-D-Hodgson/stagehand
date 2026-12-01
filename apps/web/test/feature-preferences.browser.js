import assert from 'node:assert/strict';
import test from 'node:test';
import { zipSync, strFromU8, strToU8, unzipSync } from 'fflate';
import { chromium } from 'playwright';
import { createServer } from 'vite';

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
    { action: 'type', locator: { role: 'textbox' }, text: { var: 'message' } },
    { action: 'assertText', locator: { role: 'heading' }, expected: { default: 'hello', locales: { 'fr-CA': 'salut' } } },
    { action: 'assertValue', locator: { role: 'textbox' }, expected: { default: 'hello' }, associatedLabel: { default: { var: 'message' } } },
  ] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.equal(await page.locator('#plan-locale').count(), 0);
  assert.equal(await page.locator('#plan-browser-card').count(), 0);
  assert.equal(await page.locator('#plan-overrides-card').count(), 0);
  assert.equal(await page.locator('#plan-accessibility-card').count(), 0);
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 0);
  assert.equal(await page.locator('#plan-default-card').count(), 0);
  const planWarning = page.locator('#plan-details-heading button');
  const warningTitle = await planWarning.getAttribute('title');
  for (const feature of ['Locales', 'Variables', 'Browser settings', 'Overrides', 'Accessibility']) {
    assert.equal(warningTitle.includes(feature), true);
  }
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
  await page.getByRole('link', { name: '1. example' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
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
  await page.getByRole('link', { name: '3. Assert value' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/2');
  await page.getByRole('button', { name: 'Associated label', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByText('bonjour', { exact: true }).count() > 0, true);
  assert.equal(await page.locator('[id^="assert-value-label-variable-"]').count(), 0);
  await page.goBack();
  await page.waitForURL('**/plan/card/0');
  await page.getByRole('link', { name: '1. Type' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/0');
  assert.equal(await page.getByText('bonjour', { exact: true }).count() > 0, true);
  assert.equal(await page.locator('[id^="type-source-"]').count(), 0);
  const warning = page.getByRole('button', { name: 'Feature: Variables' }).last();
  await warning.evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Enabled' }).evaluate((element) => element.click());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('stagehand.editor-features') ?? '{}').variables === true);
  assert.equal(await page.locator('[id^="type-source-"]').count(), 1);
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-variables').evaluate((element) => element.click());
  await page.locator('#feature-locale').evaluate((element) => element.click());
  await page.locator('#feature-browser').evaluate((element) => element.click());
  await page.locator('#feature-overrides').evaluate((element) => element.click());
  await page.locator('#feature-accessibility').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.locator('[id^="type-source-"]').count(), 0);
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
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-variables').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.getByRole('heading', { name: 'Variables', exact: true }).count(), 1);
  await page.getByRole('link', { name: '1. example' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  assert.equal(await page.locator('#case-browser-card-0').count(), 1);
  assert.equal(await page.locator('#case-overrides-card-0').count(), 1);
  assert.equal(await page.locator('#case-accessibility-card-0').count(), 1);
  await page.getByRole('link', { name: '1. Type' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0/step/0');
  assert.equal(await page.locator('input[value="message"]').isChecked(), true);
  await page.getByRole('button', { name: 'Overrides', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Features', exact: true }).evaluate((element) => element.click());
  await page.locator('#feature-overrides').evaluate((element) => element.click());
  await page.locator('#features-heading').locator('..').locator('button').evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Overrides', exact: true }).count(), 0);
  assert.equal(await page.locator('input[value="message"]').isChecked(), true);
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
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedSteps: { existing: [{ action: 'navigate', protocol: 'https://', url: 'example.com' }] }, cases: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.equal(await page.locator('#shared-steps-heading').count(), 0);
  await page.getByRole('button', { name: 'Feature: Shared Steps' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Enabled', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('#shared-steps-heading').count(), 1);
  await page.locator('section[aria-labelledby="shared-steps-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.locator('#shared-steps-id').fill('existing');
  await page.locator('#shared-steps-id').blur();
  assert.equal(await page.getByText('This group name is already in use.').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Create', exact: true }).isDisabled(), true);
  await page.locator('#shared-steps-id').fill('sign-in');
  await page.getByRole('button', { name: 'Create', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: 'sign-in', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in');
  assert.equal(await page.getByRole('heading', { name: 'sign-in', exact: true }).count(), 1);
  await page.locator('#case-references-heading').locator('..').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Navigate', exact: true }).evaluate((element) => element.click());
  await page.locator('#navigate-url').fill('example.com');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '1. Navigate', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  assert.equal(await page.getByRole('heading', { name: '1. Navigate', exact: true }).count(), 1);
  await page.locator('#type-text-0').fill('example.org');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.body.textContent?.includes('Changes applied'));
  await page.getByRole('button', { name: 'Waits', exact: true }).evaluate((element) => element.click());
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Wait for delay', exact: true }).evaluate((element) => element.click());
  await page.locator('#wait-delay').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '1. Wait for delay', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0/wait/before/0');
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  await page.getByRole('heading', { name: '1. Navigate', exact: true }).waitFor();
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
  assert.equal(await page.getByRole('link', { name: 'existing', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedSteps, { ...plan.sharedSteps, 'sign-in': [{ action: 'navigate', protocol: 'https://', url: 'example.org', before: [{ delay: 1 }] }] });
});


