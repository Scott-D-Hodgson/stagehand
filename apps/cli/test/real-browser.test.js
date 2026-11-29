import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { validateResult } from '@stagehand/result-model';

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
  await writeFile(planPath, JSON.stringify({ version: 1, id: 'synthetic', defaults: { locale: 'en-CA', browser: { headless: true } }, variables: { input: { default: { env: 'STAGEHAND_SYNTHETIC_VALUE' } } }, cases: [{ path: 'cases/example.json' }] }));
  const casePath = join(directory, 'cases', 'example.json');
  const steps = [
    { action: 'navigate', protocol: 'http://', url: `127.0.0.1:${port}/` },
    { action: 'fill', locator: { role: 'textbox', name: 'Name' }, value: { var: 'input' } },
    { action: 'assertValue', locator: { role: 'textbox', name: 'Name' }, expected: { default: { var: 'input' } } },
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
  const zipPlan = { version: 1, id: 'synthetic', defaults: { locale: 'en-CA', browser: { headless: true } }, variables: { input: { default: { env: 'STAGEHAND_SYNTHETIC_VALUE' } } }, cases: [{ path: 'cases/example.json' }] };
  await writeFile(archivePath, zipSync({ 'plan.json': strToU8(JSON.stringify(zipPlan)), 'cases/example.json': strToU8(JSON.stringify({ version: 1, id: 'example', steps })) }));
  const zipPassed = await invoke(archivePath);
  assert.equal(zipPassed.code, 0, zipPassed.stderr);
  assert.match(zipPassed.stdout, /Run: passed/);
  steps.push({ action: 'assertText', locator: { role: 'heading', name: 'Welcome' }, expected: { default: 'Incorrect' } });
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
