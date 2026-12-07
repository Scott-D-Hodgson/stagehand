import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { rolldown } from 'rolldown';

/*
Builds an experimental Windows executable with external browser dependencies.
---
Inputs: A built CLI and the workspace's installed Rolldown, Playwright, and axe packages.
---
Output: A fresh package under tmp containing the executable, runtime packages, and notices.
*/
async function buildPrototype() {
  if (process.platform !== 'win32') {
    throw new Error('This prototype must be built on Windows.');
  }
  const temporaryRoot = resolve('tmp');
  await mkdir(temporaryRoot, { recursive: true });
  const directory = await mkdtemp(resolve(temporaryRoot, 'sea-package-'));
  const packageDirectory = resolve(directory, 'package');
  await mkdir(packageDirectory);
  const dependencies = [
    { name: 'playwright', version: '1.64.1', dependencies: { 'playwright-core': '1.64.1' } },
    { name: 'playwright-core', version: '1.64.1', dependencies: {} },
    { name: '@axe-core/playwright', version: '4.14.0', dependencies: { 'axe-core': '~4.14.0' } },
    { name: 'axe-core', version: '4.14.0', dependencies: {} },
  ];
  for (const dependency of dependencies) {
    const source = resolve('node_modules', dependency.name);
    const metadata = JSON.parse(await readFile(resolve(source, 'package.json'), 'utf8'));
    if (metadata.name !== dependency.name || metadata.version !== dependency.version || JSON.stringify(metadata.dependencies ?? {}) !== JSON.stringify(dependency.dependencies)) {
      throw new Error(`Unexpected runtime package metadata for ${dependency.name}; review the packaging dependency graph.`);
    }
    const destination = resolve(packageDirectory, 'node_modules', dependency.name);
    await mkdir(resolve(destination, '..'), { recursive: true });
    await cp(source, destination, { recursive: true, errorOnExist: true, force: false });
  }
  await cp(resolve('LICENSE'), resolve(packageDirectory, 'LICENSE'), { errorOnExist: true, force: false });
  await cp(resolve('THIRD-PARTY-NOTICES.md'), resolve(packageDirectory, 'THIRD-PARTY-NOTICES.md'), { errorOnExist: true, force: false });
  const bundlePath = resolve(directory, 'external.mjs');
  const bridgePath = resolve(directory, 'bridge.mjs');
  const executablePath = resolve(packageDirectory, 'stagehand-prototype.exe');
  const configurationPath = resolve(directory, 'sea.json');
  const bundle = await rolldown({ input: 'apps/cli/dist/main.js', platform: 'node', external: ['playwright', '@axe-core/playwright'] });
  try {
    await bundle.write({ file: bundlePath, format: 'esm' });
  } finally {
    await bundle.close();
  }
  const source = await readFile(bundlePath, 'utf8');
  const imports = 'import AxeBuilder from "@axe-core/playwright";\nimport { chromium, errors } from "playwright";\nimport { createRequire } from "module";';
  const bridge = 'import { createRequire } from "node:module";\nconst seaRequire = createRequire(process.execPath);\nconst AxeBuilder = seaRequire("@axe-core/playwright");\nconst { chromium, errors } = seaRequire("playwright");';
  if (!source.includes(imports)) {
    throw new Error('The generated imports changed; review the experimental dependency bridge.');
  }
  await writeFile(bridgePath, source.replace(imports, bridge));
  await writeFile(configurationPath, JSON.stringify({ main: bridgePath, mainFormat: 'module', output: executablePath }, null, 2));
  const result = spawnSync(process.execPath, ['--build-sea', configurationPath], { stdio: 'inherit' });
  if (result.error !== undefined || result.status !== 0) {
    throw result.error ?? new Error(`Node SEA build exited with status ${result.status}.`);
  }
  process.stdout.write(`Experimental package: ${packageDirectory}\n`);
}

await buildPrototype();
