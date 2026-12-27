import { describe, expect, it } from 'vitest';
import type { EditorBundleDraft } from '../../services/planDraftService';
import { preparePortableBundleExport } from './exportService';
import { readPortableBundleFile } from './importService';

/*
Creates one valid bundle containing the implemented M11 configuration surface.
---
Inputs: None.
---
Output: A representative editable plan and case bundle for preservation checks.
*/
function createM11ConfigurationBundle(): EditorBundleDraft {
  return {
    cases: {
      'cases/account.json': {
        id: 'account',
        settings: {
          accessibility: { enabled: false, failOnViolation: false, tags: [] },
          browser: { timeZone: 'Europe/Paris', viewport: { height: 900, width: 1440 } },
          timeout: 20_000,
          retryCount: 2,
        },
        steps: [
          {
            action: 'navigate', name: 'Navigate', description: 'Exercise the navigate step',
            after: [{ timeout: 5_000, waitForState: 'networkidle' }],
            before: [{ delay: 250 }],
            protocol: 'https://',
            timeout: 15_000,
            url: 'example.test/account',
          },
          {
            action: 'click', name: 'Click', description: 'Exercise the click step',
            after: [{ delay: 100 }],
            before: [{ timeout: 2_000, waitFor: { name: 'Sign in', role: 'button' } }],
            locator: { name: 'Continue', role: 'button' },
            scrollIntoView: false,
            timeout: 10_000,
          },
          {
            action: 'type', name: 'Type', description: 'Exercise the type step',
            locator: { name: 'Email', role: 'textbox' },
            text: 'author@example.test',
          },
          {
            action: 'fill', name: 'Fill', description: 'Exercise the fill step',
            locator: { name: 'Name', role: 'textbox' },
            value: 'Stagehand Author',
          },
          {
            action: 'selectOption', name: 'Select option', description: 'Exercise the selectOption step',
            label: 'Canada',
            locator: { name: 'Country', role: 'combobox' },
          },
          {
            action: 'assertText', name: 'Assert text', description: 'Exercise the assertText step',
            expected: { default: 'Welcome', locales: { 'fr-CA': 'Bienvenue' } },
            locator: { name: 'Welcome', role: 'heading' },
            soft: true,
          },
          {
            action: 'assertHtml', name: 'Assert HTML', description: 'Exercise the assertHtml step',
            expected: { default: '<strong>Welcome</strong>', locales: { 'fr-CA': '<strong>Bienvenue</strong>' } },
            locator: { name: 'Welcome', role: 'heading' },
          },
          {
            action: 'assertValue', name: 'Assert value', description: 'Exercise the assertValue step',
            associatedLabel: { default: 'Email address', locales: { 'fr-CA': 'Adresse courriel' } },
            before: [{ timeout: 2_000, waitFor: { name: 'Email', role: 'textbox' } }],
            expected: { default: 'author@example.test', locales: { 'fr-CA': 'auteur@example.test' } },
            locator: { name: 'Email', role: 'textbox' },
            soft: true,
          },
          { action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'Exercise the retryCheckpoint step' },
        ],
        version: 1,
      },
    },
    plan: {
      cases: [{ path: 'cases/account.json' }],
      defaults: {
        accessibility: { enabled: true, failOnViolation: true, tags: ['wcag2a'] },
        browser: { headless: false, timeZone: 'America/Toronto', type: 'chromium', viewport: { height: 720, width: 1280 } },
        locale: 'fr-CA',
        timeout: 30_000,
      },
      id: 'm11-configuration',
      version: 1,
    },
  };
}

describe('M11 configuration portable-bundle preservation', () => {
  it('preserves Case notification configuration through recovery copying and ZIP round trips', async () => {
    const draft = createM11ConfigurationBundle();
    const current = draft.cases['cases/account.json']!;
    draft.cases['cases/account.json'] = { ...current, settings: { ...current.settings, notifications: { ifttt: { event: 'stagehand_attempt', keyEnv: 'IFTTT_WEBHOOK_KEY' } } } };
    const { copyEditorBundleDraft } = await import('../../services/planDraftService');
    const snapshot = copyEditorBundleDraft(draft);
    const exported = preparePortableBundleExport(snapshot);
    expect(exported.valid).toBe(true);
    if (!exported.valid) {
      return;
    }
    const imported = await readPortableBundleFile({ arrayBuffer: async () => Uint8Array.from(exported.bundle.bytes).buffer as ArrayBuffer });
    expect(imported).toEqual({ valid: true, draft });
  });
  it('round-trips Date definitions in each supported scope and their references', async () => {
    const draft = createM11ConfigurationBundle();
    const date = { type: 'date' as const, base: 'today', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } };
    draft.plan.variables = { booking: date };
    draft.plan.sharedStepsDescriptions = { fillDate: 'Enter the date' };
    draft.plan.sharedSteps = { fillDate: [{ action: 'fill', name: 'Fill', description: 'Exercise the fill step', locator: { css: '#date' }, value: '{{booking}}' }] };
    draft.cases['cases/account.json'] = {
      ...draft.cases['cases/account.json']!,
      variables: { caseDate: { ...date, base: '2024-03-01', offsetDays: -1 } },
      dataSets: { default: { dataDate: date }, alternate: { dataDate: { ...date, format: 'dd/MM/yyyy' } } },
      steps: [
        { action: 'fill', name: 'Fill', description: 'Exercise the fill step', locator: { css: '#date' }, value: '{{booking}}', variables: { stepDate: date } },
        { action: 'sharedSteps', name: 'Shared Steps', description: 'Exercise the sharedSteps step', id: 'fillDate' },
      ],
    };
    const { copyEditorBundleDraft } = await import('../../services/planDraftService');
    const snapshot = copyEditorBundleDraft(draft);
    const exported = preparePortableBundleExport(snapshot);
    expect(exported.valid).toBe(true);
    if (!exported.valid) {
      return;
    }
    const imported = await readPortableBundleFile({ arrayBuffer: async () => Uint8Array.from(exported.bundle.bytes).buffer as ArrayBuffer });
    expect(imported).toEqual({ valid: true, draft });
    expect(snapshot.plan.variables?.booking?.locales).not.toBe(draft.plan.variables?.booking?.locales);
  });
  it('preserves a shared checkpoint and its calling Case through recovery copying and ZIP round trips', async () => {
    const draft = createM11ConfigurationBundle();
    draft.plan.sharedStepsDescriptions = { login: 'Sign in' };
    draft.plan.sharedSteps = { login: [{ action: 'retryCheckpoint', name: 'Retry checkpoint', description: 'Exercise the retryCheckpoint step' }, { action: 'navigate', name: 'Navigate', description: 'Exercise the navigate step', protocol: 'https://', url: 'example.test' }] };
    draft.cases['cases/account.json']!.steps.push({ action: 'sharedSteps', name: 'Shared Steps', description: 'Exercise the sharedSteps step', id: 'login' });
    const { copyEditorBundleDraft } = await import('../../services/planDraftService');
    const snapshot = copyEditorBundleDraft(draft);
    const exported = preparePortableBundleExport(snapshot);
    expect(exported.valid).toBe(true);
    if (!exported.valid) {
      return;
    }
    const imported = await readPortableBundleFile({ arrayBuffer: async () => Uint8Array.from(exported.bundle.bytes).buffer as ArrayBuffer });
    expect(imported).toEqual({ valid: true, draft });
  });
  it('retains action and assertion variable references through recovery copying and ZIP export and import', async () => {
    const draft = createM11ConfigurationBundle();
    draft.plan.variables = { email: { default: { env: 'STAGEHAND_EMAIL' } } };
    draft.cases['cases/account.json']!.steps[0] = { action: 'navigate', name: 'Navigate', description: 'Exercise the navigate step', protocol: 'https://', url: '{{email}}', before: [{ delay: 250 }], after: [{ waitForState: 'networkidle' }] };
    draft.cases['cases/account.json']!.steps[2] = { action: 'type', name: 'Type', description: 'Exercise the type step', locator: { role: 'textbox', name: 'Email' }, text: '{{email}}' };
    draft.cases['cases/account.json']!.steps[3] = { action: 'fill', name: 'Fill', description: 'Exercise the fill step', locator: { role: 'textbox', name: 'Name' }, value: '{{email}}' };
    draft.cases['cases/account.json']!.steps[4] = { action: 'selectOption', name: 'Select option', description: 'Exercise the selectOption step', locator: { role: 'combobox', name: 'Country' }, value: '{{email}}' };
    draft.cases['cases/account.json']!.steps.push({ action: 'selectOption', name: 'Select option', description: 'Exercise the selectOption step', locator: { role: 'combobox', name: 'Region' }, label: '{{email}}' });
    draft.cases['cases/account.json']!.steps.push({ action: 'assertText', name: 'Assert text', description: 'Exercise the assertText step', locator: { role: 'heading' }, expected: { default: '{{email}}', locales: { 'fr-CA': 'Bienvenue' } } });
    draft.cases['cases/account.json']!.steps.push({ action: 'assertHtml', name: 'Assert HTML', description: 'Exercise the assertHtml step', locator: { role: 'main' }, expected: { default: '{{email}}', locales: { 'fr-CA': '<p>Bienvenue</p>' } }, before: [{ delay: 100 }] });
    draft.cases['cases/account.json']!.steps.push({ action: 'assertValue', name: 'Assert value', description: 'Exercise the assertValue step', locator: { role: 'textbox' }, expected: { default: '{{email}}', locales: { 'fr-CA': 'valeur' } }, associatedLabel: { default: '{{email}}', locales: { 'fr-CA': 'Courriel' } }, after: [{ delay: 100 }] });
    const { copyEditorBundleDraft } = await import('../../services/planDraftService');
    const snapshot = copyEditorBundleDraft(draft);
    const exported = preparePortableBundleExport(snapshot);
    expect(exported.valid).toBe(true);
    if (!exported.valid) {
      return;
    }
    const imported = await readPortableBundleFile({ arrayBuffer: async () => Uint8Array.from(exported.bundle.bytes).buffer as ArrayBuffer });
    expect(imported).toEqual({ valid: true, draft });
  });

  it('round-trips plan, case, waits, localized assertions, and associated-label expectations', async () => {
    const draft = createM11ConfigurationBundle();
    const exported = preparePortableBundleExport(draft);
    expect(exported).toMatchObject({ valid: true });
    if (!exported.valid) {
      return;
    }
    const imported = await readPortableBundleFile({
      arrayBuffer: async () => Uint8Array.from(exported.bundle.bytes).buffer as ArrayBuffer,
    });
    expect(imported).toEqual({ valid: true, draft });
  });
});
