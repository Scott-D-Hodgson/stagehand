#!/usr/bin/env node
import { defaultDependencies, runCli } from './cli.js';

const controller = new AbortController();
process.once('SIGINT', () => controller.abort());
try {
  process.exitCode = await runCli(process.argv.slice(2), defaultDependencies(controller.signal));
} catch {
  process.stderr.write('Stagehand could not complete the run.\n');
  process.exitCode = 4;
}
