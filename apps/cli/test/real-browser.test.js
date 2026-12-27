import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { mock } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { validateResult } from '@stagehand/result-model';
import { resolveLocatorTemplate, resolveNavigationTemplate } from '@stagehand/plan-schema';
import { executePlanRun, startBrowserRun } from '@stagehand/runner-core';
import { chromium } from 'playwright';

test('resolved Navigate tokens remain within their URL components in Chromium', async (t) => {
  let requestedPath = '';
  const server = createServer((request, response) => {
    if (request.url?.startsWith('/book/')) requestedPath = request.url;
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end('<!doctype html><title>URL test</title>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  let run;
  t.after(async () => {
    await run?.close();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  run = await startBrowserRun();
  const session = await run.createCaseSession();
  const result = resolveNavigationTemplate({ protocol: 'http://', address: `127.0.0.1:${server.address().port}/book/{{value}}?q={{value}}`, locale: 'en-CA', planVariables: { value: { default: 'A/B?x=1&next=2' } } });
  assert.equal(result.resolved, true);
  await session.navigate(result.url);
  assert.equal(requestedPath, '/book/A%2FB%3Fx%3D1%26next%3D2?q=A%2FB%3Fx%3D1%26next%3D2');
});

test('resolved locator templates match quoted values without changing selector structure', async (t) => {
  const run = await startBrowserRun();
  t.after(async () => run.close());
  const session = await run.createCaseSession();
  const value = `O'Reilly "North"] * , [data-office="`;
  await session.page.setContent('<button id="target">Reserve</button><button id="other">Other</button>');
  await session.page.locator('#target').evaluate((element, text) => element.setAttribute('data-office', text), value);
  const options = { locale: 'en-CA', planVariables: { office: { default: value } } };
  const css = resolveLocatorTemplate({ ...options, locator: { css: '[data-office="{{office}}"]' } });
  const xpath = resolveLocatorTemplate({ ...options, locator: { xpath: `//button[@data-office='{{office}}']` } });
  assert.equal(css.resolved, true);
  assert.equal(xpath.resolved, true);
  assert.equal(await (await session.resolveLocator(css.locator, { timeout: 1000 })).getAttribute('id'), 'target');
  assert.equal(await (await session.resolveLocator(xpath.locator, { timeout: 1000 })).getAttribute('id'), 'target');
});

test('matches CSS and XPath targets using actual normalized innerText', async (t) => {
  const run = await startBrowserRun();
  t.after(async () => run.close());
  const session = await run.createCaseSession();
  await session.page.setContent('<button class="item" id="first">Hello <span style="display:none">hidden</span>   world</button><button class="item">hello world</button>');
  const css = await session.resolveLocator({ css: '.item', innerText: ' Hello\n world ' }, { timeout: 1000 });
  assert.equal(await css.getAttribute('id'), 'first');
  const xpath = await session.resolveLocator({ xpath: '//button', innerText: 'Hello world' }, { timeout: 1000 });
  assert.equal(await xpath.getAttribute('id'), 'first');
  await session.runWaitList([{ waitFor: { css: '.item', innerText: 'Hello world' }, timeout: 1000 }]);
  await assert.rejects(session.resolveLocator({ css: '.item', innerText: 'HELLO WORLD' }, { timeout: 100 }));
  await session.page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<button class="item">Hello world</button>'); });
  await assert.rejects(session.resolveLocator({ css: '.item', innerText: 'Hello world' }, { timeout: 1000 }), /exactly one/);
  await assert.rejects(session.runWaitList([{ waitFor: { xpath: '//button', innerText: 'Hello world' }, timeout: 1000 }]), /exactly one/);
});

/*
Invokes the built CLI as a separate process.
---
Inputs: A synthetic plan path and optional result path.
---
Output: Exit status and captured command streams.
*/
async function invoke(planPath, outputPath) {
  return await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['dist/main.js', 'run', planPath, ...(outputPath === undefined ? [] : ['--output', outputPath])], { env: { ...process.env, STAGEHAND_SYNTHETIC_VALUE: 'Example' } });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', (code) => resolve({ code, stdout, stderr }));
  });
}

test('executes tokenized Navigate, locator, value, and assertion fields in Chromium', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-token-'));
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end('<!doctype html><label for="office">Office North</label><input id="office">');
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const planPath = join(directory, 'plan.json');
  const plan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA' }, variables: { office: { default: 'North' } }, cases: [{ path: 'case.json' }] };
  const caseFile = { version: 1, id: 'example', steps: [
    { action: 'navigate', name: 'Navigate', description: 'Open page', protocol: 'http://', url: `127.0.0.1:${port}/{{office}}` },
    { action: 'fill', name: 'Fill', description: 'Fill office', locator: { label: 'Office {{office}}' }, value: 'Reserve {{office}}' },
    { action: 'assertValue', name: 'Assert value', description: 'Check office', locator: { label: 'Office {{office}}' }, expected: { default: 'Reserve {{office}}' } },
  ] };
  await writeFile(planPath, JSON.stringify(plan));
  await writeFile(join(directory, 'case.json'), JSON.stringify(caseFile));
  const result = await invoke(planPath);
  assert.equal(result.code, 0, result.stderr);
});

test('runs passing and failing plans against a local page in Chromium', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-cli-'));
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><html lang="en"><title>Stagehand test</title><body><h1>Welcome</h1><label for="name">Name</label><input id="name"></body></html>');
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.equal(typeof address, 'object');
  const port = address.port;
  await mkdir(join(directory, 'cases'));
  const planPath = join(directory, 'plan.json');
  await writeFile(planPath, JSON.stringify({ version: 1, id: 'synthetic', defaults: { locale: 'en-CA', browser: { headless: true, timeZone: 'UTC' } }, variables: { input: { default: { env: 'STAGEHAND_SYNTHETIC_VALUE' } } }, cases: [{ path: 'cases/example.json' }] }));
  const casePath = join(directory, 'cases', 'example.json');
  const steps = [
    { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: `127.0.0.1:${port}/`, before: [{ waitUntil: '00:00', timeZone: 'plan' }] },
    { action: 'fill', name: 'Fill', description: 'Test Step', locator: { role: 'textbox', name: 'Name' }, value: '{{input}}' },
    { action: 'assertValue', name: 'Assert value', description: 'Test Step', locator: { role: 'textbox', name: 'Name' }, expected: { default: '{{input}}' } },
  ];
  await writeFile(casePath, JSON.stringify({ version: 1, id: 'example', steps }));
  const outputPath = join(directory, 'result.json');
  const passed = await invoke(planPath, outputPath);
  assert.equal(passed.code, 0, passed.stderr);
  assert.match(passed.stdout, /Run: passed/);
  assert.doesNotMatch(passed.stdout + passed.stderr, /STAGEHAND_SYNTHETIC_VALUE|Example/);
  const passingResult = JSON.parse(await readFile(outputPath, 'utf8'));
  assert.deepEqual(validateResult(passingResult), { valid: true });
  assert.equal(passingResult.run.outcome, 'passed');
  assert.deepEqual(passingResult.cases[0].steps.map(({ index, outcome }) => ({ index, outcome })), [
    { index: 0, outcome: 'passed' },
    { index: 1, outcome: 'passed' },
    { index: 2, outcome: 'passed' },
  ]);
  assert.ok(passingResult.cases[0].steps.every((step) => Number.isInteger(step.durationMs) && step.durationMs >= 0));
  assert.doesNotMatch(JSON.stringify(passingResult), /Example/);
  const archivePath = join(directory, 'bundle.zip');
  const zipPlan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA', browser: { headless: true, timeZone: 'UTC' } }, variables: { input: { default: { env: 'STAGEHAND_SYNTHETIC_VALUE' } } }, cases: [{ path: 'cases/example.json' }] };
  await writeFile(archivePath, zipSync({ 'plan.json': strToU8(JSON.stringify(zipPlan)), 'cases/example.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) }));
  const zipPassed = await invoke(archivePath);
  assert.equal(zipPassed.code, 0, zipPassed.stderr);
  assert.match(zipPassed.stdout, /Run: passed/);
  steps.push({ action: 'assertText', name: 'Assert text', description: 'Test Step', locator: { role: 'heading', name: 'Welcome' }, expected: { default: 'Incorrect' } });
  await writeFile(casePath, JSON.stringify({ version: 1, id: 'example', steps }));
  const failed = await invoke(planPath);
  assert.equal(failed.code, 1, failed.stderr);
  assert.match(failed.stdout, /Run: failed/);
  await writeFile(archivePath, zipSync({ 'plan.json': strToU8(JSON.stringify(zipPlan)), 'cases/example.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) }));
  const zipFailed = await invoke(archivePath, outputPath);
  assert.equal(zipFailed.code, 1, zipFailed.stderr);
  assert.match(zipFailed.stdout, /Run: failed/);
  const failedResult = JSON.parse(await readFile(join(directory, 'result (1).json'), 'utf8'));
  assert.deepEqual(validateResult(failedResult), { valid: true });
  assert.equal(failedResult.run.outcome, 'failed');
  assert.deepEqual(failedResult.cases[0].steps.map((step) => step.outcome), ['passed', 'passed', 'passed', 'failed']);
  assert.equal(failedResult.cases[0].steps[3].assertions[0].mode, 'hard');
  assert.doesNotMatch(JSON.stringify(failedResult), /Example/);
});

test('resolves a localized Date variable in a Chromium run', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-date-'));
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><title>Date test</title><input id="date">');
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const plan = { version: 1, id: 'date-plan', defaults: { locale: 'fr-CA' }, variables: { date: { type: 'date', base: '2026-12-05', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } } }, cases: [{ path: 'case.json' }] };
  const caseFile = { version: 1, id: 'date-case', steps: [
    { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: `127.0.0.1:${server.address().port}/` },
    { action: 'fill', name: 'Fill', description: 'Test Step', locator: { css: '#date' }, value: '{{date}}' },
    { action: 'assertValue', name: 'Assert value', description: 'Test Step', locator: { css: '#date' }, expected: { default: '2027-01-03' } },
  ] };
  await writeFile(join(directory, 'plan.json'), JSON.stringify(plan));
  await writeFile(join(directory, 'case.json'), JSON.stringify(caseFile));
  const result = await invoke(join(directory, 'plan.json'), join(directory, 'result.json'));
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /Run: passed/);
  assert.equal(validateResult(JSON.parse(await readFile(join(directory, 'result.json'), 'utf8'))).valid, true);
});

test('retries a failed assertion after a shared checkpoint in Chromium', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-retry-'));
  const requests = [];
  const workCookies = [];
  let workVisits = 0;
  const server = createServer((request, response) => {
    requests.push(request.url);
    if (request.url === '/start') {
      response.setHeader('set-cookie', 'stagehand_synthetic=present; Path=/; HttpOnly; SameSite=Lax');
    }
    if (request.url === '/work') {
      workCookies.push(request.headers.cookie ?? '');
    }
    const value = request.url === '/work' && ++workVisits > 1 && (request.headers.cookie ?? '').includes('stagehand_synthetic=present') ? 'Ready' : 'Waiting';
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(`<!doctype html><title>Retry test</title><h1>${value}</h1>`);
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await mkdir(join(directory, 'cases'));
  const plan = {
    version: 1,
    id: 'retry-example',
    defaults: { locale: 'en-CA' },
    cases: [{ path: 'cases/example.json' }],
    sharedStepsDescriptions: { checkpoint: 'Checkpoint group' },
    sharedSteps: { checkpoint: [{ action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'Test Step' }] },
  };
  const caseFile = {
    version: 1,
    id: 'retry-case',
    settings: { retryCount: 1 },
    steps: [
      { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: `127.0.0.1:${port}/start` },
      { action: 'sharedSteps', name: 'Shared Steps', description: 'Test Step', id: 'checkpoint' },
      { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: `127.0.0.1:${port}/work` },
      { action: 'assertText', name: 'Assert text', description: 'Test Step', locator: { css: 'h1' }, expected: { default: 'Ready' } },
    ],
  };
  const planPath = join(directory, 'plan.json');
  const outputPath = join(directory, 'result.json');
  await writeFile(planPath, JSON.stringify(plan));
  await writeFile(join(directory, 'cases/example.json'), JSON.stringify(caseFile));
  const result = await invoke(planPath, outputPath);
  assert.equal(result.code, 0, result.stderr);
  const document = JSON.parse(await readFile(outputPath, 'utf8'));
  assert.deepEqual(validateResult(document), { valid: true });
  assert.deepEqual(document.cases[0].attempts.map(({ startIndex, outcome }) => ({ startIndex, outcome })), [
    { startIndex: 0, outcome: 'failed' },
    { startIndex: 2, outcome: 'passed' },
  ]);
  assert.equal(requests.filter((url) => url === '/start').length, 1);
  assert.equal(requests.filter((url) => url === '/work').length, 2);
  assert.ok(workCookies.every((cookie) => cookie.includes('stagehand_synthetic=present')));
});

/*
Wraps a Playwright object while preserving method receivers.
---
Inputs: The original object and replacement methods.
---
Output: A proxy exposing the replacements and bound original methods.
*/
function wrapPlaywright(target, replacements) {
  return new Proxy(target, {
    get(object, key) {
      if (key in replacements) {
        return replacements[key];
      }
      const value = Reflect.get(object, key, object);
      return typeof value === 'function' ? value.bind(object) : value;
    },
  });
}

test('restarts after a real Chromium page closes and cleans up both sessions', async (t) => {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push(request.url);
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><title>Session test</title><h1>Ready</h1>');
  });
  t.after(async () => {
    mock.restoreAll();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const originalLaunch = chromium.launch.bind(chromium);
  const pages = [];
  let browser;
  let closeFirstPage = true;
  mock.method(chromium, 'launch', async (options) => {
    browser = await originalLaunch(options);
    return wrapPlaywright(browser, {
      newContext: async (contextOptions) => {
        const context = await browser.newContext(contextOptions);
        return wrapPlaywright(context, {
          newPage: async () => {
            const page = await context.newPage();
            pages.push(page);
            return wrapPlaywright(page, {
              goto: async (url, gotoOptions) => {
                if (url.endsWith('/work') && closeFirstPage) {
                  closeFirstPage = false;
                  await page.close();
                }
                return await page.goto(url, gotoOptions);
              },
            });
          },
        });
      },
    });
  });
  const outcome = await executePlanRun({
    locale: 'en-CA',
    cases: [{ case: {
      version: 1,
      id: 'session-case',
      settings: { retryCount: 1 },
      steps: [
        { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: `127.0.0.1:${port}/start` },
        { action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'Test Step' },
        { action: 'navigate', name: 'Navigate', description: 'Test Step', protocol: 'http://', url: `127.0.0.1:${port}/work` },
      ],
    } }],
  });
  assert.equal(outcome.status, 'passed', outcome.operationalError?.message);
  assert.deepEqual(outcome.cases[0].attempts.map(({ startIndex, outcome: status }) => ({ startIndex, status })), [
    { startIndex: 0, status: 'error' },
    { startIndex: 0, status: 'passed' },
  ]);
  assert.equal(requests.filter((url) => url === '/start').length, 2);
  assert.equal(requests.filter((url) => url === '/work').length, 1);
  assert.equal(pages.length, 2);
  assert.ok(pages.every((page) => page.isClosed()));
  assert.equal(browser.isConnected(), false);
});
