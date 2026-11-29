import assert from 'node:assert/strict';
import test from 'node:test';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPlanFile } from '@stagehand/plan-engine';
import { runCli } from '../dist/cli.js';
import { loadPortablePlan } from '../dist/portable-plan.js';
import { strToU8, zipSync } from 'fflate';

const plan = {
  defaults: { locale: 'fr-CA', timeout: 1200, browser: { headless: true }, accessibility: { enabled: false } },
  variables: { name: { default: 'example' } },
  sharedSteps: { intro: [{ action: 'click', locator: { role: 'button' } }] },
};
const caseFile = { id: 'example', version: 1, settings: { timeout: 1500 }, steps: [] };

/*
Creates an isolated command harness with a synthetic loaded plan.
---
Inputs: Optional run outcome overrides.
---
Output: Captured streams, runner arguments, and injectable dependencies.
*/
function createHarness(outcome = {}) {
  const stdout = [];
  const stderr = [];
  const calls = [];
  const dependencies = {
    load: async () => ({ valid: true, plan, cases: [{ value: caseFile }], fingerprint: { algorithm: 'sha256-v1', digest: 'unused' } }),
    run: async (options) => {
      calls.push(options);
      return { status: 'passed', counts: { passed: 1, failed: 0, error: 0, cancelled: 0 }, cases: [], durationMs: 0, ...outcome };
    },
    environment: { SAMPLE: 'synthetic' },
    stdout: (message) => stdout.push(message),
    stderr: (message) => stderr.push(message),
  };
  return { stdout, stderr, calls, dependencies };
}

test('maps plan and case settings to the runner and reports a passing run', async () => {
  const harness = createHarness();
  assert.equal(await runCli(['run', 'plan.json'], harness.dependencies), 0);
  assert.deepEqual(harness.calls[0], { cases: [{ case: caseFile, settings: caseFile.settings }], locale: 'fr-CA', runSettings: { timeout: 1200, browser: { headless: true }, accessibility: { enabled: false } }, environment: { SAMPLE: 'synthetic' }, planVariables: plan.variables, sharedSteps: plan.sharedSteps });
  assert.match(harness.stderr[0], /authorized/);
  assert.match(harness.stdout[0], /Run: passed/);
});

test('rejects invalid arguments and loaded plans without starting the runner', async () => {
  const harness = createHarness();
  assert.equal(await runCli(['run'], harness.dependencies), 3);
  harness.dependencies.load = async () => ({ valid: false, issues: [{ path: '/cases/0', message: 'Invalid case.', reference: 'cases/example.json' }] });
  assert.equal(await runCli(['run', 'plan.json'], harness.dependencies), 3);
  assert.match(harness.stderr.at(-1), /cases\/example\.json.*Invalid case/);
  assert.equal(harness.calls.length, 0);
});

test('maps run outcomes and preflight errors to documented exit codes', async () => {
  for (const [status, expected] of [['failed', 1], ['cancelled', 2], ['error', 4]]) {
    const harness = createHarness({ status });
    assert.equal(await runCli(['run', 'plan.json'], harness.dependencies), expected);
  }
  const preflight = createHarness({ status: 'error', preflightError: { message: 'Missing variable.' } });
  assert.equal(await runCli(['run', 'plan.json'], preflight.dependencies), 3);
  assert.match(preflight.stderr.at(-1), /Missing variable/);
});

test('reports a failed case with its step diagnostics', async () => {
  const harness = createHarness({ status: 'failed', cases: [{ caseId: 'checkout', outcome: { status: 'failed' }, diagnostics: [{ stepIndex: 1, message: 'A hard assertion failed.' }], softFailures: [{ stepIndex: 2, message: 'A soft assertion failed.' }] }] });
  assert.equal(await runCli(['run', 'plan.json'], harness.dependencies), 1);
  assert.match(harness.stdout[0], /checkout: failed/);
  assert.ok(harness.stderr.some((message) => message.includes('checkout, step 2: A hard assertion failed.')));
  assert.ok(harness.stderr.some((message) => message.includes('checkout, step 3: A soft assertion failed.')));
});

test('gives safe guidance for missing Chromium dependencies', async () => {
  const harness = createHarness({ status: 'error', operationalError: new Error('error while loading shared libraries: synthetic-private-detail') });
  assert.equal(await runCli(['run', 'plan.json'], harness.dependencies), 4);
  assert.ok(harness.stderr.some((message) => message.includes('playwright install-deps chromium')));
  assert.ok(harness.stderr.every((message) => !message.includes('synthetic-private-detail')));
});

test('prints help without loading or executing a plan', async () => {
  const harness = createHarness();
  assert.equal(await runCli(['--help'], harness.dependencies), 0);
  assert.match(harness.stdout[0], /stagehand run/);
  assert.equal(harness.calls.length, 0);
});

test('loads a real plan and referenced case before delegating to the runner', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-cli-load-'));
  t.after(async () => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'cases'));
  await writeFile(join(directory, 'plan.json'), JSON.stringify({ version: 1, id: 'synthetic', defaults: { locale: 'fr-CA', timeout: 1234 }, cases: [{ path: 'cases/one.json' }] }));
  await writeFile(join(directory, 'cases', 'one.json'), JSON.stringify({ version: 1, id: 'one', settings: { timeout: 4321 }, steps: [{ action: 'navigate', protocol: 'https://', url: 'example.test' }] }));
  const harness = createHarness();
  harness.dependencies.load = loadPlanFile;
  assert.equal(await runCli(['run', join(directory, 'plan.json')], harness.dependencies), 0);
  assert.equal(harness.calls[0].locale, 'fr-CA');
  assert.equal(harness.calls[0].runSettings.timeout, 1234);
  assert.equal(harness.calls[0].cases[0].settings.timeout, 4321);
  assert.equal(harness.calls[0].cases[0].case.steps[0].url, 'example.test');
});

test('the built executable displays help and rejects a missing plan', async () => {
  const invoke = (args) => new Promise((resolve) => {
    execFile(process.execPath, ['dist/main.js', ...args], (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr }));
  });
  const help = await invoke(['--help']);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /stagehand run/);
  const missing = await invoke(['run', 'missing-synthetic-plan.json']);
  assert.equal(missing.code, 3);
  assert.match(missing.stderr, /plan/i);
});

test('loads a portable bundle and preserves its plan-file fingerprint', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-cli-zip-'));
  t.after(async () => rm(directory, { recursive: true, force: true }));
  await mkdir(join(directory, 'cases'));
  const planBytes = strToU8(JSON.stringify({ version: 1, id: 'synthetic', cases: [{ path: 'cases/one.json' }] }));
  const caseBytes = strToU8(JSON.stringify({ version: 1, id: 'one', steps: [{ action: 'navigate', protocol: 'https://', url: 'example.test' }] }));
  await writeFile(join(directory, 'plan.json'), planBytes);
  await writeFile(join(directory, 'cases', 'one.json'), caseBytes);
  await writeFile(join(directory, 'bundle.zip'), zipSync({ 'plan.json': planBytes, 'cases/one.json': caseBytes }));
  const archive = await loadPortablePlan(join(directory, 'bundle.zip'));
  const file = await loadPlanFile(join(directory, 'plan.json'));
  assert.equal(archive.valid, true);
  assert.equal(file.valid, true);
  assert.deepEqual(archive, file);
  const harness = createHarness();
  harness.dependencies.load = loadPortablePlan;
  assert.equal(await runCli(['run', join(directory, 'bundle.zip')], harness.dependencies), 0);
  assert.equal(harness.calls[0].cases[0].case.id, 'one');
});

test('rejects malformed, unsafe, incomplete and unexpected archive entries before execution', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'stagehand-cli-bad-zip-'));
  t.after(async () => rm(directory, { recursive: true, force: true }));
  const validPlan = strToU8(JSON.stringify({ version: 1, id: 'synthetic', cases: [{ path: 'cases/one.json' }] }));
  const validCase = strToU8(JSON.stringify({ version: 1, id: 'one', steps: [] }));
  const oversized = zipSync({ 'plan.json': new Uint8Array(33 * 1024 * 1024) });
  const archives = [strToU8('not a zip'), zipSync({ 'cases/one.json': validCase }), zipSync({ 'plan.json': strToU8('{') }), zipSync({ 'plan.json': validPlan }), zipSync({ 'plan.json': validPlan, 'cases/one.json': validCase, '../outside.json': strToU8('{}') }), zipSync({ 'plan.json': validPlan, 'cases/one.json': validCase, 'extra.json': strToU8('{}') }), oversized];
  for (const bytes of archives) {
    const path = join(directory, 'invalid.zip');
    await writeFile(path, bytes);
    const harness = createHarness();
    harness.dependencies.load = loadPortablePlan;
    assert.equal(await runCli(['run', path], harness.dependencies), 3);
    assert.equal(harness.calls.length, 0);
    assert.ok(harness.stderr.length > 0);
  }
});
