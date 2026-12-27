import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { validateResult } from '@stagehand/result-model';
import { strToU8, zipSync } from 'fflate';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');

test('Windows package runs a ZIP in Chromium with accessibility and writes a valid result', { skip: process.platform !== 'win32' || process.arch !== 'x64' }, async (t) => {
  const build = spawnSync(process.execPath, ['apps/cli/packaging/windows/build.mjs'], { cwd: repositoryRoot, encoding: 'utf8' });
  assert.equal(build.status, 0, build.stderr);
  const packageDirectory = build.stdout.match(/^Experimental package: (.+)$/m)?.[1]?.trim();
  assert.ok(packageDirectory, build.stdout);
  const fixtureDirectory = await mkdtemp(join(repositoryRoot, 'artifacts', 'package-browser-test-'));
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><html lang="en"><title>Stagehand test</title><main><h1>Welcome</h1></main></html>');
  });
  t.after(async () => await new Promise((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose())));
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
  const address = server.address();
  assert.equal(typeof address, 'object');
  const plan = { version: 1, id: 'packaged-test', defaults: { locale: 'en-CA', accessibility: { enabled: true } }, cases: [{ path: 'case.json' }] };
  const caseFile = { version: 1, id: 'local', steps: [{ action: 'navigate', name: 'Navigate', description: 'Open the local page', protocol: 'http://', url: `127.0.0.1:${address.port}/` }, { action: 'assertText', name: 'Assert text', description: 'Check the welcome heading', locator: { role: 'heading', name: 'Welcome' }, expected: { default: 'Welcome' } }] };
  const bundlePath = join(fixtureDirectory, 'plan.zip');
  const resultPath = join(fixtureDirectory, 'result.json');
  await writeFile(bundlePath, zipSync({ 'plan.json': strToU8(JSON.stringify(plan)), 'case.json': strToU8(JSON.stringify(caseFile)) }));
  const result = await new Promise((resolveRun, reject) => {
    const child = spawn(join(packageDirectory, 'stagehand.exe'), ['run', bundlePath, '--output', resultPath], { cwd: fixtureDirectory });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', (code) => resolveRun({ code, stdout, stderr }));
  });
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /Run: passed/);
  const document = JSON.parse(await readFile(resultPath, 'utf8'));
  assert.deepEqual(validateResult(document), { valid: true });
  assert.equal(document.run.outcome, 'passed');
});
