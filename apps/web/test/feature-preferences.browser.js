import assert from 'node:assert/strict';
import test from 'node:test';
import { zipSync, strFromU8, strToU8, unzipSync } from 'fflate';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { validateCase } from '@stagehand/plan-schema';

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
  const caseFile = { version: 1, id: 'case-id', steps: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'names.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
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
  await page.getByRole('link', { name: '1. case-id', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('#plan-name').locator('..').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('heading', { name: 'Readable plan', exact: true }).waitFor();
  await page.getByRole('link', { name: '1. case-id', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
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
  const testCase = { version: 1, id: 'example', settings: { retryCount: 2 }, steps: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await page.getByRole('link', { name: '1. example', exact: true }).click();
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
  const warning = page.locator('article').filter({ hasText: '1. example' }).getByRole('button', { name: 'Feature: Notifications' });
  await warning.click();
  await page.getByRole('button', { name: 'Enabled', exact: true }).click();
  await page.getByRole('link', { name: '1. example', exact: true }).click();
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
  await page.getByRole('button', { name: 'Variables', exact: true }).click();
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
  await page.getByText('booking', { exact: true }).first().click();
  await page.waitForURL('**/plan/variable/**');
  assert.equal(await page.locator('#variable-page-description').inputValue(), 'Booking date');
  assert.equal(await page.getByRole('button', { name: 'Matching steps', exact: true }).getAttribute('aria-expanded'), 'false');
  await page.getByRole('button', { name: 'Matching steps', exact: true }).click();
  await page.getByRole('button', { name: 'Matching cases', exact: true }).click();
  assert.equal(await page.getByText('Case matches are not available yet.').isVisible(), true);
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
  await page.getByRole('button', { name: 'Variables', exact: true }).click();
  assert.match(await page.locator('article').filter({ hasText: 'booking' }).innerText(), /2024-02-29/);
  await page.getByText('booking', { exact: true }).first().click();
  assert.equal(await page.locator('#variable-page-description').inputValue(), 'Booking date updated');
  await page.getByText('fr-CA: yyyy-MM-dd', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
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
  const testCase = { version: 1, id: 'example', variables: { caseDate: date }, dataSets: { default: { dataDate: date } }, steps: [{ action: 'fill', description: 'Test Step', locator: { css: '#date' }, value: { var: 'booking' }, variables: { stepDate: date } }] };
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
  const testCase = { version: 1, id: 'example', settings: { timeout: 5000 }, steps: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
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
  await page.getByRole('button', { name: 'Apply description', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await steps.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Retry checkpoint', exact: true }).click();
  await page.locator('#checkpoint-description').fill('Initial checkpoint');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const checkpoint = steps.locator('article').filter({ hasText: '2. Retry checkpoint' });
  await checkpoint.waitFor();
  assert.equal(await checkpoint.getByRole('button', { name: 'Edit', exact: true }).count(), 0);
  await checkpoint.getByRole('link', { name: '2. Retry checkpoint', exact: true }).click();
  await page.waitForURL('**/plan/card/0/step/1');
  await page.locator('#step-description').fill('Checkpoint description\nSecond line');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('#step-description').inputValue(), 'Checkpoint description\nSecond line');
  await page.getByRole('button', { name: 'Apply description', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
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
  assert.deepEqual(exportedCase.steps, [{ ...testCase.steps[0], description: 'Navigate description\nSecond line' }, { action: 'retryCheckpoint', description: 'Checkpoint description\nSecond line' }]);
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
  const testCase = { version: 1, id: 'example', steps: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await page.locator('#fill-description').fill('Test Step');
  await page.locator('#fill-role').fill('textbox');
  await page.locator('#fill-name').fill('Name');
  await page.locator('#fill-value').fill('before');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const card = page.locator('article').filter({ hasText: '2. Fill' });
  await card.getByText('before', { exact: true }).waitFor();
  await card.getByRole('link', { name: '2. Fill', exact: true }).click();
  const fillDetails = page.locator('section[aria-label="Fill step details"]');
  assert.deepEqual(await fillDetails.locator('h2').allTextContents(), ['Waits Before', 'Locator', 'Value', 'Waits After']);
  await fillDetails.getByRole('button', { name: 'Value', exact: true }).click();
  assert.equal(await page.locator('#type-text-1').inputValue(), 'before');
  await page.locator('#type-source-1').check();
  await page.locator('input[name="type-variable-1"][value="greeting"]').check();
  assert.equal(await page.locator('#type-text-1').count(), 0);
  await page.locator('#type-source-1').uncheck();
  assert.equal(await page.locator('#type-text-1').inputValue(), 'before');
  assert.equal(await page.locator('input[name="type-variable-1"]').count(), 0);
  await page.locator('#type-text-1').fill('after');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await fillDetails.getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#fill-role-1').inputValue(), 'textbox');
  await page.locator('#fill-name-1').fill('Updated name');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Fill' }).getByText('after', { exact: true }).waitFor();
  await page.locator('article').filter({ hasText: '2. Fill' }).getByText(/Updated name/).waitFor();
  for (const [kind, value] of [['css', '#startDate'], ['xpath', '//input[@id="startDate"]'], ['label', 'Start date']]) {
    await page.locator('article').filter({ hasText: '2. Fill' }).getByRole('link', { name: '2. Fill', exact: true }).click();
    await fillDetails.getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#fill-locator-type-${kind}`).click();
    await page.locator('#fill-locator-value-1').fill(value);
    if (kind === 'xpath') {
      await page.locator('#fill-inner-text-1').fill('XPath target');
    }
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '2. Fill' }).getByText(value, { exact: false }).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '2. Fill' }).getByText(/XPath target/).waitFor();
    }
  }
  await page.locator('article').filter({ hasText: '2. Fill' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#fill-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#fill-locator-value').inputValue(), 'Start date');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Fill', exact: true }).click();
  await page.locator('#fill-description').fill('Test Step');
  await page.locator('#fill-locator-choice-css').check({ force: true });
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
  await fillDetails.getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#fill-inner-text-2').inputValue(), 'Initial');
  await page.locator('#fill-inner-text-2').fill('   ');
  await page.locator('#fill-inner-text-2').blur();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#fill-inner-text-2').fill('Updated');
  await page.locator('#fill-locator-value-2').fill('#updated');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '3. Fill' }).getByText(/Updated/).waitFor();
  await page.locator('article').filter({ hasText: '3. Fill' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#fill-locator-inner-text').inputValue(), 'Updated');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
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
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { greeting: { default: 'hello' } }, cases: [{ path: 'cases/example.json' }] };
  const testCase = { version: 1, id: 'example', steps: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('#type-description').fill('Test Step');
  await page.locator('#type-role').fill('textbox');
  await page.locator('#type-name').fill('Name');
  await page.locator('#type-text').fill('before');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const card = page.locator('article').filter({ hasText: '2. Type' });
  await card.getByText('before', { exact: true }).waitFor();
  await card.getByRole('link', { name: '2. Type', exact: true }).click();
  const typeDetails = page.locator('section[aria-label="Type step details"]');
  assert.deepEqual(await typeDetails.locator('h2').allTextContents(), ['Waits Before', 'Locator', 'Text', 'Waits After']);
  await typeDetails.getByRole('button', { name: 'Text', exact: true }).click();
  assert.equal(await page.locator('#type-text-1').inputValue(), 'before');
  await page.locator('#type-source-1').check();
  await page.locator('input[name="type-variable-1"][value="greeting"]').check();
  await page.locator('#type-source-1').uncheck();
  assert.equal(await page.locator('#type-text-1').inputValue(), 'before');
  await page.locator('#type-source-1').check();
  await page.locator('input[name="type-variable-1"][value="greeting"]').check();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await typeDetails.getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#type-role-1').inputValue(), 'textbox');
  await page.locator('#type-name-1').fill('Updated name');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  const updated = page.locator('article').filter({ hasText: '2. Type' });
  await updated.getByText('hello', { exact: true }).waitFor();
  await updated.getByText(/Updated name/).waitFor();
  await updated.getByText(/Variable: greeting/).waitFor();
  for (const [kind, value] of [['css', '#name'], ['xpath', '//input[@id="name"]'], ['label', 'Name']]) {
    await page.locator('article').filter({ hasText: '2. Type' }).getByRole('link', { name: '2. Type', exact: true }).click();
    await typeDetails.getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#type-locator-type-${kind}`).click();
    await page.locator('#type-locator-value-1').fill(value);
    if (kind === 'xpath') {
      await page.locator('#type-inner-text-1').fill('Variable target');
    }
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '2. Type' }).getByText(value, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '2. Type' }).getByText(/Variable: greeting/).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '2. Type' }).getByText(/Variable target/).waitFor();
    }
  }
  await page.locator('article').filter({ hasText: '2. Type' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#type-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#type-locator-value').inputValue(), 'Name');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('#type-description').fill('Test Step');
  await page.locator('#type-locator-choice-css').check({ force: true });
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
  await typeDetails.getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#type-inner-text-2').inputValue(), 'Initial target');
  await page.locator('#type-inner-text-2').fill('   ');
  await page.locator('#type-inner-text-2').blur();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#type-inner-text-2').fill('Updated target');
  await page.locator('#type-locator-value-2').fill('#updated');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '3. Type' }).getByText(/Updated target/).waitFor();
  await page.locator('article').filter({ hasText: '3. Type' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#type-locator-inner-text').inputValue(), 'Updated target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[1], { action: 'type', description: 'Test Step', locator: { label: 'Name' }, text: { var: 'greeting' } });
  assert.deepEqual(exportedCase.steps[2], { action: 'type', description: 'Test Step', locator: { css: '#updated', innerText: 'Updated target' }, text: 'new text' });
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
  const original = { action: 'click', locator: { role: 'button', name: 'Before' }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], scrollIntoView: false, variables: { sample: { default: 'value' } } };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  const quickAdd = page.getByRole('group', { name: 'Quick add steps' });
  for (const label of ['Navigate', 'Click', 'Type', 'Fill', 'Select option', 'Assert text', 'Assert HTML', 'Assert value']) {
    const quickButton = quickAdd.getByRole('button', { name: `Add ${label}`, exact: true });
    assert.equal(await quickButton.getAttribute('title'), `Add ${label}`);
    await quickButton.click();
    await page.getByRole('heading', { name: label, exact: true }).waitFor();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  }
  await quickAdd.getByRole('button', { name: 'Add Retry checkpoint', exact: true }).click();
  const checkpointDialog = page.locator('#checkpoint-heading').locator('..').locator('..');
  await checkpointDialog.getByRole('heading', { name: 'Retry checkpoint', exact: true }).waitFor();
  assert.equal(await checkpointDialog.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await checkpointDialog.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await page.getByRole('link', { name: '2. Retry checkpoint', exact: true }).count(), 0);
  await page.getByRole('link', { name: '1. Click', exact: true }).click();
  const clickDetails = page.locator('section[aria-label="Click step details"]');
  await clickDetails.getByRole('heading', { name: 'Waits Before', exact: true }).waitFor();
  assert.deepEqual(await clickDetails.locator('h2').allTextContents(), ['Waits Before', 'Locator', 'Waits After', 'Overrides']);
  assert.equal(await clickDetails.getByRole('button', { name: 'Locator', exact: true }).getAttribute('aria-expanded'), 'false');
  await clickDetails.getByRole('button', { name: 'Locator', exact: true }).click();
  await clickDetails.getByRole('button', { name: 'Waits Before', exact: true }).click();
  await clickDetails.getByRole('link', { name: '1. Wait for delay', exact: true }).waitFor();
  await clickDetails.getByRole('button', { name: 'Waits After', exact: true }).click();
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
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Apply description', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#click-role-0').inputValue(), 'button');
  await page.locator('#click-name-0').fill('After');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await page.locator('article').filter({ hasText: '1. Click' }).getByText(/After/).waitFor();
  for (const [kind, target] of [['css', '#submit'], ['xpath', '//button[@id="submit"]'], ['label', 'Submit']]) {
    await page.locator('article').filter({ hasText: '1. Click' }).getByRole('link', { name: '1. Click', exact: true }).click();
    await page.getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#click-locator-type-${kind}`).click();
    assert.equal(await page.locator(`#click-locator-type-${kind}`).getAttribute('aria-pressed'), 'true');
    await page.locator('#click-locator-value-0').fill(target);
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.waitForURL('**/plan/card/0');
    await page.locator('article').filter({ hasText: '1. Click' }).getByText(target, { exact: false }).waitFor();
  }
  await page.locator('article').filter({ hasText: '1. Click' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#click-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#click-locator-value').inputValue(), 'Submit');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Click', exact: true }).click();
  await page.locator('#click-description').fill('Test Step');
  assert.equal(await page.locator('#click-locator-choice-role').isChecked(), true);
  await page.locator('#click-locator-choice-css').check({ force: true });
  await page.locator('#click-locator-value').fill('#new');
  await page.locator('#click-locator-inner-text').fill('New target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Click' }).getByText(/#new/).waitFor();
  await page.locator('article').filter({ hasText: '2. Click' }).getByText(/New target/).waitFor();
  await page.getByRole('link', { name: '2. Click', exact: true }).click();
  await page.getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#click-inner-text-1').inputValue(), 'New target');
  await page.locator('#click-inner-text-1').fill('   ');
  await page.locator('#click-inner-text-1').blur();
  await page.getByText('Enter text containing at least one non-whitespace character.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#click-inner-text-1').fill('Updated target');
  await page.locator('#click-locator-value-1').fill('#updated');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByText('Leave this page without applying your changes?').waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await page.locator('article').filter({ hasText: '2. Click' }).getByText(/Updated target/).waitFor();
  await page.locator('article').filter({ hasText: '2. Click' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#click-locator-inner-text').inputValue(), 'Updated target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Click', exact: true }).click();
  await page.locator('#click-description').fill('Test Step');
  assert.equal(await page.locator('#click-locator-choice-css').isChecked(), true);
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
  assert.deepEqual(exportedCase.steps[1], { action: 'click', description: 'Test Step', locator: { css: '#updated', innerText: 'Updated target' } });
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
  const original = { action: 'navigate', protocol: 'https://', url: 'old.test', description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], variables: { sample: { default: 'value' } } };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Navigate', exact: true }).click();
  assert.deepEqual(await page.locator('section[aria-label="Navigate step details"] h2').allTextContents(), ['Waits Before', 'Navigate URL', 'Waits After']);
  await page.locator('section[aria-label="Navigate step details"]').getByRole('button', { name: 'Navigate URL', exact: true }).click();
  assert.equal(await page.locator('#navigate-protocol-0').inputValue(), 'https://');
  assert.equal(await page.locator('#type-text-0').inputValue(), 'old.test');
  await page.locator('#navigate-protocol-0').selectOption('http://');
  await page.locator('#type-source-0').check();
  await page.locator('input[name="type-variable-0"][value="site"]').check();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '1. Navigate' }).getByText(/example\.test/).waitFor();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Navigate', exact: true }).click();
  await page.locator('#navigate-description').fill('Test Step');
  await page.locator('#navigate-protocol').selectOption('http://');
  await page.locator('#navigate-url').fill('new.test');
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
    const validation = savedCase === undefined ? undefined : validateCase({ ...savedCase, steps: [...savedCase.steps, { action: 'navigate', description: 'Test Step', protocol: 'http://', url: inputState?.value }] });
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
  assert.deepEqual(exportedCase.steps[0], { ...original, protocol: 'http://', url: { var: 'site' } });
  assert.deepEqual(exportedCase.steps[1], { action: 'navigate', description: 'Test Step', protocol: 'http://', url: 'new.test' });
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
  const original = { action: 'selectOption', locator: { role: 'combobox', name: 'Choice' }, value: 'old', description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], scrollIntoView: false, variables: { sample: { default: 'value' } } };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Select option', exact: true }).click();
  assert.deepEqual(await page.locator('section[aria-label="Select option step details"] h2').allTextContents(), ['Waits Before', 'Locator', 'Selection', 'Waits After']);
  await page.locator('section[aria-label="Select option step details"]').getByRole('button', { name: 'Selection', exact: true }).click();
  await page.locator('#select-mode-label-0').check();
  await page.locator('#type-source-0').check();
  await page.locator('input[name="type-variable-0"][value="choice"]').check();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '1. Select option' }).getByText(/Example/).waitFor();
  for (const [kind, target] of [['css', '#choice'], ['xpath', '//select[@id="choice"]'], ['label', 'Choose one']]) {
    await page.locator('article').filter({ hasText: '1. Select option' }).getByRole('link', { name: '1. Select option', exact: true }).click();
    await page.locator('section[aria-label="Select option step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#select-option-locator-type-${kind}`).click();
    await page.locator('#select-option-locator-value-0').fill(target);
    if (kind === 'xpath') {
      await page.locator('#select-option-inner-text-0').fill('Available');
    }
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Select option' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Select option' }).getByText(/Variable: choice/).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Select option' }).getByText(/Available/).waitFor();
    }
  }
  await page.locator('article').filter({ hasText: '1. Select option' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#select-option-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#select-option-locator-value').inputValue(), 'Choose one');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Select option', exact: true }).click();
  await page.locator('#select-option-description').fill('Test Step');
  await page.locator('#select-option-locator-choice-css').check({ force: true });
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
  await page.locator('section[aria-label="Select option step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#select-option-inner-text-1').inputValue(), 'Initial target');
  await page.locator('#select-option-inner-text-1').fill('   ');
  await page.locator('#select-option-inner-text-1').blur();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#select-option-inner-text-1').fill('Updated target');
  await page.locator('#select-option-locator-value-1').fill('#updated-choice');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Select option' }).getByText(/Updated target/).waitFor();
  await page.locator('article').filter({ hasText: '2. Select option' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#select-option-locator-inner-text').inputValue(), 'Updated target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  const { value: _value, ...withoutValue } = original;
  assert.deepEqual(exportedCase.steps[0], { ...withoutValue, locator: { label: 'Choose one' }, label: { var: 'choice' } });
  assert.deepEqual(exportedCase.steps[1], { action: 'selectOption', description: 'Test Step', locator: { css: '#updated-choice', innerText: 'Updated target' }, label: 'New' });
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
  const original = { action: 'assertText', locator: { role: 'heading', name: 'Title' }, expected: { default: 'Before', locales: { 'fr-CA': 'Avant' } }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], soft: true };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Assert text', exact: true }).click();
  assert.deepEqual(await page.locator('section[aria-label="Assert text step details"] h2').allTextContents(), ['Waits Before', 'Locator', 'Expected text', 'Waits After', 'Locales']);
  await page.locator('section[aria-label="Assert text step details"]').getByRole('button', { name: 'Expected text', exact: true }).click();
  await page.locator('#assert-text-variable-0').check();
  await page.locator('#assert-text-variable-0').uncheck();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*Avant/).waitFor();
  await page.locator('#assert-text-variable-0').check();
  await page.locator('input[name="assert-text-variable-picker-0"][value="greeting"]').check();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  for (const [kind, target] of [['css', '#title'], ['xpath', '//h1[@id="title"]'], ['label', 'Title']]) {
    await page.locator('article').filter({ hasText: '1. Assert text' }).getByRole('link', { name: '1. Assert text', exact: true }).click();
    await page.locator('section[aria-label="Assert text step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#assert-text-locator-type-${kind}`).click();
    await page.locator('#assert-text-locator-value-0').fill(target);
    if (kind === 'xpath') {
      await page.locator('#assert-text-inner-text-0').fill('Target text');
    }
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Assert text' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Assert text' }).getByText(/Variable: greeting/).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Assert text' }).getByText(/Target text/).waitFor();
    }
  }
  await page.locator('article').filter({ hasText: '1. Assert text' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#assert-text-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#assert-text-locator-value').inputValue(), 'Title');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Assert text', exact: true }).click();
  await page.locator('#assert-text-description').fill('Test Step');
  await page.locator('#assert-text-locator-choice-css').check({ force: true });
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
  await page.locator('section[aria-label="Assert text step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#assert-text-inner-text-1').inputValue(), 'Initial target');
  await page.locator('#assert-text-inner-text-1').fill('   ');
  await page.locator('#assert-text-inner-text-1').blur();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#assert-text-inner-text-1').fill('Updated target');
  await page.locator('#assert-text-locator-value-1').fill('#updated-title');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Assert text' }).getByText(/Updated target/).waitFor();
  await page.locator('article').filter({ hasText: '2. Assert text' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#assert-text-locator-inner-text').inputValue(), 'Updated target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, locator: { label: 'Title' }, expected: { default: { var: 'greeting' } } });
  assert.deepEqual(exportedCase.steps[1], { action: 'assertText', description: 'Test Step', locator: { css: '#updated-title', innerText: 'Updated target' }, expected: { default: 'New' } });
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
  const original = { action: 'assertValue', locator: { role: 'heading', name: 'Title' }, expected: { default: 'Before', locales: { 'fr-CA': 'Avant' } }, associatedLabel: { default: 'Name', locales: { 'fr-CA': 'Nom' } }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], soft: true };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Assert value', exact: true }).click();
  assert.deepEqual(await page.locator('section[aria-label="Assert value step details"] h2').allTextContents(), ['Waits Before', 'Locator', 'Expected value', 'Waits After', 'Associated label', 'Locales']);
  await page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Expected value', exact: true }).click();
  await page.locator('#assert-value-variable-0').check();
  await page.locator('#assert-value-variable-0').uncheck();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*Avant/).waitFor();
  await page.locator('#assert-value-variable-0').check();
  await page.locator('input[name="assert-value-variable-picker-0"][value="greeting"]').check();
  await page.locator('#assert-value-expected').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('button', { name: 'Associated label', exact: true }).click();
  await page.locator('#assert-value-label-variable-0').check();
  await page.locator('#assert-value-label-variable-0').uncheck();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*Nom/).waitFor();
  await page.locator('#assert-value-label-variable-0').check();
  await page.locator('input[name="assert-value-label-picker-0"][value="greeting"]').check();
  await page.locator('#assert-value-associated-label').getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  for (const [kind, target] of [['css', '#title'], ['xpath', '//input[@id="title"]'], ['label', 'Title']]) {
    await page.locator('article').filter({ hasText: '1. Assert value' }).getByRole('link', { name: '1. Assert value', exact: true }).click();
    await page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#assert-value-locator-type-${kind}`).click();
    await page.locator('#assert-value-locator-value-0').fill(target);
    if (kind === 'xpath') {
      await page.locator('#assert-value-inner-text-0').fill('Target text');
    }
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Assert value' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Assert value' }).getByText(/Variable: greeting/).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Assert value' }).getByText(/Target text/).waitFor();
    }
  }
  await page.locator('article').filter({ hasText: '1. Assert value' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#assert-value-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#assert-value-locator-value').inputValue(), 'Title');
  await page.locator('#assert-value-locator-choice-css').check({ force: true });
  await page.locator('#assert-value-locator-value').fill('#existing');
  await page.locator('#assert-value-locator-inner-text').fill('Existing target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Assert value', exact: true }).click();
  await page.locator('#assert-value-description').fill('Test Step');
  await page.locator('#assert-value-locator-choice-css').check({ force: true });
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
  await page.locator('section[aria-label="Assert value step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#assert-value-inner-text-1').inputValue(), 'Initial target');
  await page.locator('#assert-value-inner-text-1').fill('   ');
  await page.locator('#assert-value-inner-text-1').blur();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#assert-value-inner-text-1').fill('Updated target');
  await page.locator('#assert-value-locator-value-1').fill('#updated-title');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Assert value' }).getByText(/Updated target/).waitFor();
  await page.locator('article').filter({ hasText: '2. Assert value' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#assert-value-locator-inner-text').inputValue(), 'Updated target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, locator: { css: '#existing', innerText: 'Existing target' }, expected: { default: { var: 'greeting' } }, associatedLabel: { default: { var: 'greeting' } } });
  assert.deepEqual(exportedCase.steps[1], { action: 'assertValue', description: 'Test Step', locator: { css: '#updated-title', innerText: 'Updated target' }, expected: { default: 'New' } });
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
  const original = { action: 'assertHtml', locator: { role: 'heading', name: 'Title' }, expected: { default: '<b>Before</b>', locales: { 'fr-CA': '<b>Avant</b>' } }, description: 'Context', timeout: 5000, before: [{ delay: 100 }], after: [{ waitForState: 'domcontentloaded' }], soft: true };
  const testCase = { version: 1, id: 'example', steps: [original] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(testCase)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Assert HTML', exact: true }).click();
  assert.deepEqual(await page.locator('section[aria-label="Assert HTML step details"] h2').allTextContents(), ['Waits Before', 'Locator', 'Expected HTML', 'Waits After', 'Locales']);
  await page.locator('section[aria-label="Assert HTML step details"]').getByRole('button', { name: 'Expected HTML', exact: true }).click();
  await page.locator('#assert-html-variable-0').check();
  await page.locator('#assert-html-variable-0').uncheck();
  await page.getByRole('button', { name: 'Locales', exact: true }).click();
  await page.locator('section[aria-label="Locale overrides"]').getByText(/fr-CA:\s*<b>Avant<\/b>/).waitFor();
  await page.locator('#assert-html-variable-0').check();
  await page.locator('input[name="assert-html-variable-picker-0"][value="greeting"]').check();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  for (const [kind, target] of [['css', '#title'], ['xpath', '//h1[@id="title"]'], ['label', 'Title']]) {
    await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByRole('link', { name: '1. Assert HTML', exact: true }).click();
    await page.locator('section[aria-label="Assert HTML step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
    await page.getByRole('link', { name: 'Locator', exact: true }).click();
    await page.locator(`#assert-html-locator-type-${kind}`).click();
    await page.locator('#assert-html-locator-value-0').fill(target);
    if (kind === 'xpath') {
      await page.locator('#assert-html-inner-text-0').fill('Target text');
    }
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await page.getByRole('link', { name: 'Return', exact: true }).click();
    await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByText(target, { exact: false }).waitFor();
    await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByText(/Variable: greeting/).waitFor();
    if (kind === 'xpath') {
      await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByText(/Target text/).waitFor();
    }
  }
  await page.locator('article').filter({ hasText: '1. Assert HTML' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#assert-html-locator-choice-label').isChecked(), true);
  assert.equal(await page.locator('#assert-html-locator-value').inputValue(), 'Title');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Assert HTML', exact: true }).click();
  await page.locator('#assert-html-description').fill('Test Step');
  await page.locator('#assert-html-locator-choice-css').check({ force: true });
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
  await page.locator('section[aria-label="Assert HTML step details"]').getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#assert-html-inner-text-1').inputValue(), 'Initial target');
  await page.locator('#assert-html-inner-text-1').fill('   ');
  await page.locator('#assert-html-inner-text-1').blur();
  assert.equal(await page.getByRole('button', { name: 'Apply', exact: true }).isDisabled(), true);
  await page.locator('#assert-html-inner-text-1').fill('Updated target');
  await page.locator('#assert-html-locator-value-1').fill('#updated-title');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.locator('article').filter({ hasText: '2. Assert HTML' }).getByText(/Updated target/).waitFor();
  await page.locator('article').filter({ hasText: '2. Assert HTML' }).getByRole('button', { name: 'Edit', exact: true }).click();
  assert.equal(await page.locator('#assert-html-locator-inner-text').inputValue(), 'Updated target');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  const exportedCase = JSON.parse(strFromU8(exported['cases/example.json']));
  assert.deepEqual(exportedCase.steps[0], { ...original, locator: { label: 'Title' }, expected: { default: { var: 'greeting' } } });
  assert.deepEqual(exportedCase.steps[1], { action: 'assertHtml', description: 'Test Step', locator: { css: '#updated-title', innerText: 'Updated target' }, expected: { default: '<b>New</b>' } });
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
    { action: 'type', description: 'Test Step', locator: { role: 'textbox' }, text: { var: 'message' } },
    { action: 'assertText', description: 'Test Step', locator: { role: 'heading' }, expected: { default: 'hello', locales: { 'fr-CA': 'salut' } } },
    { action: 'assertValue', description: 'Test Step', locator: { role: 'textbox' }, expected: { default: 'hello' }, associatedLabel: { default: { var: 'message' } } },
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
  await page.getByRole('button', { name: 'Text', exact: true }).click();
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
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedStepsDescriptions: { existing: 'Existing group' }, sharedSteps: { existing: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.com' }] }, cases: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  assert.equal(await page.locator('#shared-steps-heading').count(), 0);
  await page.getByRole('button', { name: 'Feature: Shared Steps' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Enabled', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.locator('#shared-steps-heading').count(), 1);
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  await page.locator('section[aria-labelledby="shared-steps-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.locator('#shared-steps-id').fill('existing');
  await page.locator('#shared-steps-id').blur();
  assert.equal(await page.getByText('This group name is already in use.').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Create', exact: true }).isDisabled(), true);
  await page.locator('#shared-steps-id').fill('sign-in');
  await page.locator('#shared-group-description').fill('Sign in to the application');
  await page.getByRole('button', { name: 'Create', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: 'sign-in', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in');
  assert.equal(await page.getByRole('heading', { name: 'sign-in', exact: true }).count(), 1);
  assert.equal(await page.locator('#shared-steps-description').inputValue(), 'Sign in to the application');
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
  await page.getByRole('link', { name: '1. Navigate', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  assert.equal(await page.getByRole('heading', { name: '1. Navigate', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Navigate URL', exact: true }).click();
  await page.locator('#type-text-0').fill('example.org');
  await page.getByRole('button', { name: 'Apply', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.body.textContent?.includes('Changes applied'));
  await page.getByRole('button', { name: 'Waits Before', exact: true }).evaluate((element) => element.click());
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Wait for delay', exact: true }).evaluate((element) => element.click());
  await page.locator('#wait-delay').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '1. Wait for delay', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0/wait/before/0');
  await page.locator('#before-wait-0-description').fill('Delay context');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0');
  await page.getByRole('heading', { name: '1. Navigate', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Waits Before', exact: true }).evaluate((element) => element.click());
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Wait for Role Locator', exact: true }).evaluate((element) => element.click());
  await page.locator('#wait-locator-role').fill('button');
  await page.locator('#wait-locator-name').fill('Continue');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-locator-role').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '2. Wait for Role Locator', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/shared-steps/sign-in/step/0/wait/before/1');
  await page.locator('#before-wait-1-description').fill('Locator context');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Waits Before', exact: true }).evaluate((element) => element.click());
  await page.locator('section[aria-labelledby="before-waits-heading"]').getByRole('button', { name: 'Add' }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Wait for page state', exact: true }).evaluate((element) => element.click());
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
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  assert.equal(await page.getByRole('link', { name: 'existing', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedSteps, { ...plan.sharedSteps, 'sign-in': [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.org', before: [{ delay: 1, description: 'Delay context' }, { waitFor: { role: 'button', name: 'Continue' }, timeout: 1000, description: 'Locator context' }, { waitForState: 'networkidle', timeout: 1000, description: 'Page context' }] }] });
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
  const step = { action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test', before: [{ waitFor: { label: 'Ready' } }, { delay: 100 }, { waitFor: { label: 'Continue' } }], after: [{ waitFor: { label: 'Done' } }] };
  const caseFile = { version: 1, id: 'example', steps: [step] };
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'waits.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Navigate', exact: true }).click();
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  const before = page.locator('section[aria-labelledby="before-waits-heading"]');
  await before.getByRole('link', { name: '1. Wait for Label Locator', exact: true }).waitFor();
  await before.getByRole('link', { name: '3. Wait for Label Locator', exact: true }).waitFor();
  await before.getByRole('link', { name: '2. Wait for delay', exact: true }).click();
  await page.waitForURL('**/wait/before/1');
  await page.locator('#before-wait-1-delay').fill('250');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  const delayCard = before.getByRole('article').filter({ has: page.getByRole('link', { name: '2. Wait for delay', exact: true }) });
  await delayCard.getByRole('button', { name: 'Promote', exact: true }).click();
  await before.getByRole('link', { name: '1. Wait for delay', exact: true }).waitFor();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Wait for page state', exact: true }).click();
  await page.locator('#wait-state').selectOption('networkidle');
  await page.locator('#wait-state').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '4. Wait for page state', exact: true }).waitFor();
  await page.getByText('Saved locally.', { exact: true }).waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  await before.getByRole('link', { name: '4. Wait for page state', exact: true }).waitFor();
  const stateCard = before.getByRole('article').filter({ has: page.getByRole('link', { name: '4. Wait for page state', exact: true }) });
  await stateCard.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).last().click();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Wait for CSS Locator', exact: true }).click();
  await page.locator('#wait-locator-css').fill('#ready');
  await page.locator('#wait-locator-inner-text').fill('Ready');
  await page.locator('#wait-timeout').fill('1000');
  await page.locator('#wait-locator-css').locator('xpath=ancestor::form').getByRole('button', { name: 'Add', exact: true }).click();
  await before.getByRole('link', { name: '4. Wait for CSS Locator', exact: true }).click();
  await page.waitForURL('**/wait/before/3');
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
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  await before.getByText('#finished', { exact: true }).waitFor();
  await before.getByText('Finished', { exact: true }).waitFor();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Wait for XPath Locator', exact: true }).click();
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
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  await before.getByText('//button[@id="done"]', { exact: true }).waitFor();
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Wait for Label Locator', exact: true }).click();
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
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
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
    window.bootstrap = { Modal: class {
      constructor(element) { this.element = element; }
      show() { this.element.removeAttribute('aria-hidden'); this.element.style.display = 'block'; this.element.dispatchEvent(new Event('shown.bs.modal')); }
      hide() { this.element.setAttribute('aria-hidden', 'true'); this.element.style.display = 'none'; this.element.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }, Toast: class { show() {} hide() {} dispose() {} } };
  });
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, cases: [{ path: 'case.json' }] };
  const steps = [{ action: 'click', description: 'Test Step', locator: { css: '.item', innerText: 'Ready' } }, { action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test', before: [{ waitFor: { xpath: '//button', innerText: 'Continue' } }] }];
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'condition.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  const card = page.locator('article').filter({ has: page.getByRole('link', { name: '1. Click', exact: true }) });
  assert.equal(await card.getByRole('button', { name: 'Edit', exact: true }).count(), 1);
  await card.getByRole('link', { name: '1. Click', exact: true }).click();
  await page.getByRole('button', { name: 'Locator', exact: true }).click();
  await page.getByRole('link', { name: 'Locator', exact: true }).click();
  assert.equal(await page.locator('#click-inner-text-0').inputValue(), 'Ready');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await page.getByRole('link', { name: '2. Navigate', exact: true }).click();
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  await page.getByRole('link', { name: '1. Wait for XPath Locator', exact: true }).waitFor();
  await page.getByText('Continue', { exact: true }).waitFor();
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
  const caseFile = { version: 1, id: 'example', steps: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.test' }] };
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' });
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'clock.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.getByRole('link', { name: '1. example', exact: true }).click();
  await page.getByRole('link', { name: '1. Navigate', exact: true }).click();
  await page.getByRole('button', { name: 'Waits Before', exact: true }).click();
  const before = page.locator('section[aria-labelledby="before-waits-heading"]');
  await before.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Wait for clock time', exact: true }).click();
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
  await page.getByText('Saved locally.', { exact: true }).waitFor();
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
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { message: { default: 'plan value' } }, sharedStepsDescriptions: { empty: 'Empty group', login: 'Sign in', logout: 'Sign out' }, sharedSteps: { empty: [], login: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.com' }, { action: 'type', description: 'Test Step', locator: { role: 'textbox' }, text: { var: 'message' } }], logout: [{ action: 'click', description: 'Test Step', locator: { role: 'button', name: 'Sign out' } }] }, cases: [{ path: 'cases/example.json' }] };
  const caseDraft = { version: 1, id: 'example', variables: { message: { default: 'case value' } }, steps: [] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/example.json': strToU8(JSON.stringify(caseDraft)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  const loginCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'login', exact: true }) });
  const logoutCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'logout', exact: true }) });
  const emptyCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'empty', exact: true }) });
  const caseCard = page.locator('article').filter({ has: page.getByRole('link', { name: '1. example', exact: true }) });
  assert.equal(await emptyCard.locator('.step-pattern i.fa-empty-set').count(), 12);
  assert.equal(await caseCard.locator('.step-pattern i.fa-empty-set').count(), 12);
  assert.equal(await loginCard.locator('.step-pattern i').count(), 12);
  assert.equal(await loginCard.locator('.step-pattern i.fa-location-arrow').count(), 6);
  assert.equal(await loginCard.locator('.step-pattern i.fa-keyboard').count(), 6);
  assert.equal(await logoutCard.locator('.step-pattern i.fa-arrow-pointer').count(), 12);
  await page.getByRole('link', { name: '1. example' }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  await page.locator('#case-references-heading').locator('..').getByRole('button', { name: 'Add', exact: true }).evaluate((element) => element.click());
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).evaluate((element) => element.click());
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#shared-reference-id').selectOption('login');
  await page.locator('#shared-reference-description').fill('Test Step');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).waitFor();
  const referenceCard = page.getByRole('article').filter({ has: page.getByRole('link', { name: '1. Shared Steps', exact: true }) });
  await referenceCard.getByRole('button', { name: 'Edit', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-reference-id').selectOption('logout');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  const updatedReference = page.getByRole('article').filter({ has: page.getByText('logout', { exact: true }) });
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
  await page.getByRole('button', { name: 'Apply description', exact: true }).evaluate((element) => element.click());
  await page.waitForFunction(() => document.body.textContent?.includes('Changes applied'));
  await page.getByRole('link', { name: 'Return', exact: true }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).waitFor();
  await referenceCard.getByRole('button', { name: 'Edit', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-reference-id').selectOption('logout');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await referenceCard.getByText('logout', { exact: true }).waitFor();
  await referenceCard.getByRole('button', { name: 'Edit', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-reference-id').selectOption('login');
  assert.equal(await page.locator('#shared-reference-description').inputValue(), 'Reference description');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await referenceCard.getByText('login', { exact: true }).waitFor();
  await referenceCard.getByRole('button', { name: 'Clone', exact: true }).evaluate((element) => element.click());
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
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/example.json'])).steps, [{ action: 'sharedSteps', id: 'login', description: 'Reference description' }]);
  await page.getByRole('link', { name: 'synthetic', exact: true }).first().evaluate((element) => element.click());
  await page.waitForURL('**/plan');
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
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
          cases: { 'cases/example.json': { version: 1, id: 'example', steps: [{ action: 'sharedSteps', description: 'Test Step', id: 'missing' }] } },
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
  const caseCard = page.locator('article').filter({ has: page.getByRole('link', { name: '1. example' }) });
  await page.getByRole('alert').getByText('1 case needs attention.', { exact: true }).waitFor();
  assert.equal(await caseCard.evaluate((element) => element.classList.contains('border-danger')), true);
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  await page.getByRole('alert').getByText('2 shared steps need attention.', { exact: true }).waitFor();
  const groupCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'login', exact: true }) });
  assert.equal(await groupCard.evaluate((element) => element.classList.contains('border-danger')), true);
  await groupCard.getByRole('link', { name: 'login', exact: true }).click();
  await page.locator('#shared-steps-description').fill('Sign in');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  await page.getByRole('alert').getByText('1 shared step needs attention.', { exact: true }).waitFor();
  assert.equal(await groupCard.evaluate((element) => element.classList.contains('border-danger')), false);
  const logoutCard = page.locator('article').filter({ has: page.getByRole('link', { name: 'logout', exact: true }) });
  assert.equal(await logoutCard.evaluate((element) => element.classList.contains('border-danger')), true);
  await logoutCard.getByRole('link', { name: 'logout', exact: true }).click();
  await page.locator('#shared-steps-description').fill('Sign out');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  assert.equal(await page.getByText('1 shared step needs attention.', { exact: true }).count(), 0);
  assert.equal(await logoutCard.evaluate((element) => element.classList.contains('border-danger')), false);
  await page.getByRole('link', { name: '1. example' }).evaluate((element) => element.click());
  await page.waitForURL('**/plan/card/0');
  await page.getByText('Shared group "missing" is unavailable. Choose an existing group.').waitFor();
  await page.getByRole('button', { name: 'Edit', exact: true }).last().evaluate((element) => element.click());
  await page.locator('#shared-reference-id').selectOption('login');
  await page.locator('#shared-reference-description').fill('Test Step');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
  await page.getByText('Shared group "missing" is unavailable. Choose an existing group.').waitFor({ state: 'detached' });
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
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, sharedStepsDescriptions: { login: 'Sign in', unused: 'Unused group' }, sharedSteps: { login: [{ action: 'navigate', description: 'Test Step', protocol: 'https://', url: 'example.com' }], unused: [] }, cases: [{ path: 'cases/one.json' }, { path: 'cases/two.json' }] };
  const first = { version: 1, id: 'one', steps: [{ action: 'sharedSteps', description: 'Test Step', id: 'login' }] };
  const second = { version: 1, id: 'two', steps: [{ action: 'sharedSteps', description: 'Test Step', id: 'login' }, { action: 'sharedSteps', description: 'Test Step', id: 'login' }] };
  const archive = zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'cases/one.json': strToU8(JSON.stringify(first)), 'cases/two.json': strToU8(JSON.stringify(second)) });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'synthetic.zip', mimeType: 'application/zip', buffer: Buffer.from(archive) });
  await page.waitForURL('**/plan');
  const card = (name) => page.locator('article').filter({ has: page.getByRole('link', { name, exact: true }) });
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  await page.getByRole('link', { name: 'login', exact: true }).click();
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
  await page.getByRole('button', { name: 'Apply description', exact: true }).click();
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
  plan.sharedSteps.login.push({ action: 'retryCheckpoint', description: 'Shared checkpoint description' });
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await page.getByRole('link', { name: '1. one', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await page.getByRole('link', { name: '1. Shared Steps', exact: true }).click();
  await page.waitForURL('**/plan/card/0/step/0');
  await page.getByText('2. Retry checkpoint', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan/card/0');
  await page.getByRole('link', { name: 'Return', exact: true }).click();
  await page.waitForURL('**/plan');
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  await card('login').getByRole('button', { name: 'Remove', exact: true }).evaluate((element) => element.click());
  await page.getByText('cases/one.json: /steps/0/id', { exact: true }).waitFor();
  await page.getByText('cases/two.json: /steps/1/id', { exact: true }).waitFor();
  await page.locator('#bundle-issues-heading').locator('..').getByRole('button', { name: 'Close' }).evaluate((element) => element.click());
  await card('login').getByRole('button', { name: 'Edit', exact: true }).evaluate((element) => element.click());
  await page.locator('#shared-steps-id').fill('unused');
  await page.locator('#shared-steps-id').blur();
  assert.equal(await page.getByText('This group name is already in use.').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await page.locator('#shared-steps-id').fill('sign-in');
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((element) => element.click());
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
  await page.getByRole('button', { name: 'Shared Steps', exact: true }).click();
  await card('sign-in').waitFor();
  await page.getByRole('button', { name: 'Export', exact: true }).evaluate((element) => element.click());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).evaluate((element) => element.click());
  const stream = await (await downloadPromise).createReadStream();
  const chunks = [];
  for await (const chunk of stream) { chunks.push(chunk); }
  const exported = unzipSync(Buffer.concat(chunks));
  assert.deepEqual(JSON.parse(strFromU8(exported['plan.json'])).sharedSteps, { 'sign-in': plan.sharedSteps.login });
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/one.json'])).steps, [{ action: 'sharedSteps', description: 'Test Step', id: 'sign-in' }]);
  assert.deepEqual(JSON.parse(strFromU8(exported['cases/two.json'])).steps, [{ action: 'sharedSteps', description: 'Test Step', id: 'sign-in' }, { action: 'sharedSteps', description: 'Test Step', id: 'sign-in' }]);
});


