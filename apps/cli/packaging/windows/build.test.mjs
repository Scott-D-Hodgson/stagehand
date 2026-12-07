import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, rename } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');

test('Windows package includes the Node licence and refuses missing sidecar dependencies', { skip: process.platform !== 'win32' || process.arch !== 'x64' }, async () => {
  const build = spawnSync(process.execPath, ['apps/cli/packaging/windows/build.mjs'], { cwd: repositoryRoot, encoding: 'utf8' });
  assert.equal(build.status, 0, build.stderr);
  const packageDirectory = build.stdout.match(/^Experimental package: (.+)$/m)?.[1]?.trim();
  assert.ok(packageDirectory, build.stdout);
  const executable = join(packageDirectory, 'stagehand.exe');
  assert.deepEqual(await readFile(join(packageDirectory, 'NODE-LICENSE.txt')), await readFile(join(dirname(process.execPath), 'LICENSE')));
  const help = spawnSync(executable, ['--help'], { cwd: packageDirectory, encoding: 'utf8' });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /Usage: stagehand run/);
  const packageRequire = createRequire(executable);
  for (const name of ['playwright', 'playwright-core', '@axe-core/playwright', 'axe-core']) {
    const dependency = join(packageDirectory, 'node_modules', name);
    const hidden = `${dependency}.test-hidden`;
    await rename(dependency, hidden);
    try {
      const fallback = packageRequire.resolve(name);
      assert.ok(!fallback.startsWith(`${packageDirectory}\\`), `Expected an ancestor fallback for ${name}`);
      const incomplete = spawnSync(executable, ['--help'], { cwd: packageDirectory, encoding: 'utf8' });
      assert.notEqual(incomplete.status, 0, `Expected a missing ${name} to fail`);
      assert.ok(incomplete.stderr.includes(`Missing or invalid packaged dependency: ${name}`), incomplete.stderr);
    } finally {
      await rename(hidden, dependency);
    }
  }
});
