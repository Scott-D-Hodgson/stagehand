import { loadPlanFile } from '@stagehand/plan-engine';
import type { SharedSteps, VariableDefinition } from '@stagehand/plan-schema';
import { createResultDocument, executePlanRun, getLocalRunDate, prepareRunForExecution, type BrowserRunSettings, type CaseSettings, type PlanRunOptions, type PlanRunOutcome } from '@stagehand/runner-core';
import { loadPortablePlan } from './portable-plan.js';
import { writeResultFile } from './result-file.js';

interface PlanInput {
  id: string;
  version: number;
  defaults?: { locale?: string; timeout?: number; browser?: BrowserRunSettings['browser']; accessibility?: BrowserRunSettings['accessibility'] };
  variables?: Record<string, VariableDefinition>;
  sharedSteps?: SharedSteps;
}

export interface CliDependencies {
  load: typeof loadPlanFile;
  run: (options: PlanRunOptions) => Promise<PlanRunOutcome>;
  environment: Readonly<Record<string, string | undefined>>;
  stdout: (message: string) => void;
  stderr: (message: string) => void;
  signal?: AbortSignal;
}

const usage = 'Usage: stagehand run <plan.json|bundle.zip> [--output <path>]\n       stagehand --help';
const warning = 'Before running, verify you are authorized to test the target and consider side effects, network access, downloads, limits, and costs.';

/*
Provides safe guidance for common browser startup problems.
---
Inputs: A runner operational error.
---
Output: A fixed message without exposing raw browser output or secrets.
*/
function describeOperationalError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('error while loading shared libraries')) {
    return 'Chromium is missing a system library. Rebuild the dev container or run npx playwright install-deps chromium with administrator privileges.';
  }
  if (message.includes("Executable doesn't exist")) {
    return 'Playwright Chromium is not installed. Run npx playwright install chromium.';
  }
  return 'The browser or runner could not complete the plan. Check the Chromium installation and test environment.';
}

/*
Runs the command using the shared loader and runner.
---
Inputs: Command arguments and caller-provided I/O and execution dependencies.
---
Output: A stable process exit code after reporting the run outcome.
*/
export async function runCli(args: readonly string[], dependencies: CliDependencies): Promise<number> {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    dependencies.stdout(usage);
    return 0;
  }
  if ((args.length !== 2 && args.length !== 4) || args[0] !== 'run' || !args[1] || args[1].startsWith('-') || (args.length === 4 && (args[2] !== '--output' || !args[3] || args[3].startsWith('-')))) {
    dependencies.stderr(usage);
    return 3;
  }
  const loaded = await dependencies.load(args[1]);
  if (!loaded.valid) {
    for (const issue of loaded.issues) {
      dependencies.stderr(`${issue.reference ? `${issue.reference}: ` : ''}${issue.path}: ${issue.message}`);
    }
    return 3;
  }
  const plan = loaded.plan as PlanInput;
  const locale = plan.defaults?.locale ?? 'en-CA';
  const cases = loaded.cases.map(({ value }) => {
    const item = value as Record<string, unknown> & { settings?: CaseSettings };
    return { case: item, ...(item.settings === undefined ? {} : { settings: item.settings }) };
  });
  const runSettings: BrowserRunSettings = {
    ...(plan.defaults?.timeout === undefined ? {} : { timeout: plan.defaults.timeout }),
    ...(plan.defaults?.browser === undefined ? {} : { browser: plan.defaults.browser }),
    ...(plan.defaults?.accessibility === undefined ? {} : { accessibility: plan.defaults.accessibility }),
  };
  dependencies.stderr(warning);
  const runOptions: PlanRunOptions = {
    cases,
    locale,
    today: getLocalRunDate(),
    runSettings,
    environment: { ...dependencies.environment },
    ...(plan.variables === undefined ? {} : { planVariables: plan.variables }),
    ...(plan.sharedSteps === undefined ? {} : { sharedSteps: plan.sharedSteps }),
    ...(dependencies.signal === undefined ? {} : { signal: dependencies.signal }),
  };
  const startedAt = new Date().toISOString();
  const outcome = await dependencies.run(runOptions);
  const endedAt = new Date().toISOString();
  if (outcome.preflightError !== undefined) {
    dependencies.stderr(outcome.preflightError.message);
    return 3;
  }
  if (outcome.operationalError !== undefined) {
    dependencies.stderr(describeOperationalError(outcome.operationalError));
  }
  for (const item of outcome.cases) {
    dependencies.stdout(`${item.caseId}: ${item.outcome.status}`);
    for (const diagnostic of item.diagnostics) {
      dependencies.stderr(`${item.caseId}${diagnostic.stepIndex === undefined ? '' : `, step ${diagnostic.stepIndex + 1}`}: ${diagnostic.message}`);
    }
    for (const failure of item.softFailures) {
      dependencies.stderr(`${item.caseId}, step ${(failure.caseStepIndex ?? failure.stepIndex) + 1}: ${failure.message}`);
    }
  }
  dependencies.stdout(`Run: ${outcome.status} (${outcome.counts.passed} passed, ${outcome.counts.failed} failed, ${outcome.counts.error} errors, ${outcome.counts.cancelled} cancelled)`);
  if (args[3] !== undefined && (outcome.status === 'passed' || outcome.status === 'failed')) {
    try {
      const protectedValues = prepareRunForExecution(runOptions).cases.flatMap((item) => item.protectedValues);
      const result = createResultDocument({ outcome, sourcePlan: { id: plan.id, version: plan.version, fingerprint: loaded.fingerprint }, startedAt, endedAt, protectedValues });
      const savedPath = await writeResultFile(args[3], result);
      dependencies.stdout(`Result written to: ${savedPath}`);
    } catch {
      dependencies.stderr('Could not create or write the result file.');
      return 4;
    }
  }
  return outcome.status === 'passed' ? 0 : outcome.status === 'failed' ? 1 : outcome.status === 'cancelled' ? 2 : 4;
}

/*
Creates the default dependencies for a command-line invocation.
---
Inputs: An optional cancellation signal.
---
Output: The real loader, runner, environment, and console streams.
*/
export function defaultDependencies(signal?: AbortSignal): CliDependencies {
  return {
    load: (path) => path.toLowerCase().endsWith('.zip') ? loadPortablePlan(path) : loadPlanFile(path),
    run: executePlanRun,
    environment: process.env,
    stdout: (message) => process.stdout.write(`${message}\n`),
    stderr: (message) => process.stderr.write(`${message}\n`),
    ...(signal === undefined ? {} : { signal }),
  };
}
