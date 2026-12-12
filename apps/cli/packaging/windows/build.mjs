import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
process.chdir(repositoryRoot);

/*
Builds an experimental Windows package with checked sidecar dependencies.
---
Inputs: A built CLI and the workspace's installed Rolldown, Playwright, and axe packages.
---
Output: A fresh package under artifacts containing the executable, runtime packages, and notices.
*/
async function buildPackage() {
  if (process.platform !== 'win32') {
    throw new Error('This prototype must be built on Windows.');
  }
  if (process.arch !== 'x64') {
    throw new Error('This package build requires x64 Node.js.');
  }
  if (process.versions.node !== '26.12.1') {
    throw new Error('Build the package with the pinned Node.js version 26.12.1.');
  }
  const temporaryRoot = resolve('artifacts/windows-x64');
  await mkdir(temporaryRoot, { recursive: true });
  const directory = await mkdtemp(resolve(temporaryRoot, 'stagehand-'));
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
  await cp(resolve(dirname(process.execPath), 'LICENSE'), resolve(packageDirectory, 'NODE-LICENSE.txt'), { errorOnExist: true, force: false });
  const bundlePath = resolve(directory, 'external.mjs');
  const bridgePath = resolve(directory, 'bridge.mjs');
  const executablePath = resolve(packageDirectory, 'stagehand.exe');
  const configurationPath = resolve(directory, 'sea.json');
  const bundle = await rolldown({ input: 'apps/cli/dist/main.js', platform: 'node', external: ['playwright', '@axe-core/playwright'] });
  try {
    await bundle.write({ file: bundlePath, format: 'esm' });
  } finally {
    await bundle.close();
  }
  const source = await readFile(bundlePath, 'utf8');
  const imports = /import AxeBuilder from "@axe-core\/playwright";\s*import \{\s*([^}]+)\s*\} from "playwright";\s*import \{ createRequire \} from "module";/;
  const bridge = `import { createRequire } from "node:module";
import { realpathSync as seaRealpath } from "node:fs";
import { dirname as seaDirname, join as seaJoin, relative as seaRelative, isAbsolute as seaIsAbsolute } from "node:path";
const seaRequire = createRequire(process.execPath);
const seaModules = seaJoin(seaDirname(process.execPath), "node_modules");
for (const name of ["playwright", "playwright-core", "@axe-core/playwright", "axe-core"]) {
  try {
    const modulesRoot = seaRealpath(seaModules);
    const packageRoot = seaRealpath(seaJoin(seaModules, name));
    const packageLocation = seaRelative(modulesRoot, packageRoot);
    const entryLocation = seaRelative(packageRoot, seaRealpath(seaRequire.resolve(name)));
    if (!packageLocation || packageLocation.startsWith("..") || seaIsAbsolute(packageLocation) || !entryLocation || entryLocation.startsWith("..") || seaIsAbsolute(entryLocation)) {
      throw new Error("Dependency is outside the package.");
    }
  } catch {
    throw new Error("Missing or invalid packaged dependency: " + name);
  }
}
const AxeBuilder = seaRequire("@axe-core/playwright");
const { chromium, errors, selectors } = seaRequire("playwright");`;
  const matchedImports = source.match(imports);
  const playwrightImports = matchedImports?.[1]?.split(',').map((name) => name.trim()).sort();
  if (playwrightImports?.join(',') !== 'chromium,errors,selectors') {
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

await buildPackage();
