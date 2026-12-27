import { describe, expect, it } from 'vitest';
import { addCaseReference, cloneCaseStep, copyEditorBundleDraft, copyPlanDraft, createBundledEditorDraft, createBundledPlanDraft, createEmptyEditorDraft, moveCaseReference, moveCaseStep, removeCaseReference, removePlanVariable, savePlanVariable, updateCaseAccessibilitySettings, updateCaseAssertionSoft, updateCaseBrowserSettings, updateCaseDefaults, updateCaseInteractionScrollIntoView, updateCaseNotifications, updateCaseReference, updateCaseStepTimeout, updateCaseStepWaitList, updateCaseTimeout, updatePlanAccessibilitySettings, updatePlanBrowserSettings, updatePlanLocale, updatePlanTimeout } from './planDraftService';

describe('plan draft', () => {
  it('retains descriptions when saving and copying all variable definitions', () => {
    const plan = savePlanVariable(createBundledPlanDraft(), 'text', { default: 'hello', description: 'Text description', locales: { 'fr-CA': 'bonjour' } });
    const withDate = savePlanVariable(plan, 'date', { type: 'date', base: 'today', format: 'MM/dd/yyyy', description: 'Date description' });
    const copy = copyPlanDraft(withDate);
    expect(copy.variables?.text?.description).toBe('Text description');
    expect(copy.variables?.date?.description).toBe('Date description');
    expect(copy.variables?.text?.locales).not.toBe(withDate.variables?.text?.locales);
  });
  it('preserves optional names in copies and Case default updates', () => {
    const plan = { ...createBundledPlanDraft(), name: 'Readable plan', description: 'Plan description\nSecond line' };
    const original = { version: 1 as const, id: 'case-id', name: 'Readable case', description: 'Original case description', steps: [], settings: { timeout: 5000 } };
    const updated = updateCaseDefaults(original, { id: 'case-id', retryCount: 0, name: 'Changed case', description: 'Readable description' });
    expect(copyPlanDraft(plan).name).toBe('Readable plan');
    expect(copyPlanDraft(plan).description).toBe('Plan description\nSecond line');
    expect(copyEditorBundleDraft({ plan, cases: { 'case.json': original } }).cases['case.json']?.name).toBe('Readable case');
    expect(copyEditorBundleDraft({ plan, cases: { 'case.json': original } }).cases['case.json']?.description).toBe('Original case description');
    expect(updated.name).toBe('Changed case');
    expect(updated.description).toBe('Readable description');
    expect(updated.settings).toEqual({ timeout: 5000 });
    expect(updateCaseDefaults(updated, { id: 'case-id', retryCount: 0, name: undefined, description: undefined }).name).toBeUndefined();
    expect(updateCaseDefaults(updated, { id: 'case-id', retryCount: 0, name: undefined, description: undefined }).description).toBeUndefined();
    expect(original.name).toBe('Readable case');
    expect(original.description).toBe('Original case description');
  });
  it('adds and removes IFTTT settings without changing other Case settings', () => {
    const original = { version: 1 as const, id: 'case', settings: { retryCount: 2 }, steps: [] };
    const notifications = { ifttt: { event: 'case_done', keyEnv: 'IFTTT_KEY' } };
    const updated = updateCaseNotifications(original, notifications);
    expect(updated.settings).toEqual({ retryCount: 2, notifications });
    notifications.ifttt.event = 'changed';
    expect(updated.settings?.notifications?.ifttt.event).toBe('case_done');
    expect(original.settings).toEqual({ retryCount: 2 });
    expect(updateCaseNotifications(updated, undefined)).toEqual(original);
    expect(updateCaseNotifications({ version: 1, id: 'case', steps: [], settings: { notifications: updated.settings!.notifications! } }, undefined).settings).toBeUndefined();
  });
  it('copies and saves Date variable definitions without sharing locale maps', () => {
    const date = { type: 'date' as const, base: 'today', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } };
    const plan = savePlanVariable(createBundledPlanDraft(), 'booking', date);
    const copy = copyPlanDraft(plan);
    date.locales['fr-CA'] = 'dd/MM/yyyy';
    expect(plan.variables?.booking).toEqual({ type: 'date', base: 'today', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } });
    expect(copy.variables?.booking).toEqual(plan.variables?.booking);
    expect(copy.variables?.booking?.locales).not.toBe(plan.variables?.booking?.locales);
  });
  it('applies a Case identifier and retry count without changing its other settings or source', () => {
    const original = { version: 1 as const, id: 'before', settings: { timeout: 5_000 }, steps: [{ action: 'retryCheckpoint' }] };
    const result = updateCaseDefaults(original, { id: 'after', retryCount: 2, name: undefined, description: undefined });
    expect(result).toEqual({ version: 1, id: 'after', settings: { timeout: 5_000, retryCount: 2 }, steps: [{ action: 'retryCheckpoint' }] });
    expect(original.id).toBe('before');
    expect(updateCaseDefaults({ version: 1, id: 'test', steps: [] }, { id: 'test', retryCount: 0, name: undefined, description: undefined }).settings).toBeUndefined();
  });
  it('creates a fresh bundled plan with its case reference', () => {
    expect(createBundledPlanDraft()).toEqual({
      version: 1,
      id: 'editor-foundation',
      defaults: {
        accessibility: { enabled: false, failOnViolation: false },
        browser: {
          headless: true,
          timeZone: 'America/Toronto',
          viewport: { height: 720, width: 1280 },
        },
        locale: 'en-CA',
      },
      cases: [{ path: 'cases/landing-page.json' }],
    });
  });

  it('preserves unrelated plan data and raw invalid locale input', () => {
    const draft = createBundledPlanDraft();
    const updated = updatePlanLocale(draft, 'not a locale');
    expect(updated.defaults.locale).toBe('not a locale');
    expect(updated.id).toBe(draft.id);
    expect(updated.cases).toEqual(draft.cases);
    expect(draft.defaults.locale).toBe('en-CA');
  });

  it('updates plan browser defaults without changing the source draft', () => {
    const draft = createBundledPlanDraft();
    const updated = updatePlanBrowserSettings(draft, { headless: false, timeZone: 'UTC', viewport: { height: 1080, width: 1920 } });
    expect(updated.defaults.browser).toEqual({ headless: false, timeZone: 'UTC', viewport: { height: 1080, width: 1920 } });
    expect(draft.defaults.browser).toEqual({ headless: true, timeZone: 'America/Toronto', viewport: { height: 720, width: 1280 } });
  });

  it('updates the plan-wide step timeout without changing the source draft', () => {
    const draft = createBundledPlanDraft();
    const updated = updatePlanTimeout(draft, 5_000);
    expect(updated.defaults.timeout).toBe(5_000);
    expect(updatePlanTimeout(updated, undefined).defaults.timeout).toBeUndefined();
    expect(draft.defaults.timeout).toBeUndefined();
  });

  it('updates plan accessibility defaults without changing the source draft', () => {
    const draft = createBundledPlanDraft();
    const updated = updatePlanAccessibilitySettings(draft, { enabled: true, failOnViolation: true });
    expect(updated.defaults.accessibility).toEqual({ enabled: true, failOnViolation: true });
    expect(draft.defaults.accessibility).toEqual({ enabled: false, failOnViolation: false });
  });

  it('saves, renames, removes, and copies independent localized plan variables', () => {
    const draft = createBundledPlanDraft();
    const withVariable = savePlanVariable(draft, 'email', { default: 'author@example.com', locales: { 'fr-CA': 'auteur@example.com' } });
    const localizedSnapshot = copyPlanDraft(withVariable);
    const renamed = savePlanVariable(withVariable, 'accountEmail', { default: { env: 'STAGEHAND_EMAIL' } }, 'email');
    const snapshot = copyPlanDraft(renamed);
    expect(withVariable.variables).toEqual({ email: { default: 'author@example.com', locales: { 'fr-CA': 'auteur@example.com' } } });
    localizedSnapshot.variables!.email!.locales!['fr-CA'] = 'modifié@example.com';
    expect(withVariable.variables!.email!.locales!['fr-CA']).toBe('auteur@example.com');
    expect(renamed.variables).toEqual({ accountEmail: { default: { env: 'STAGEHAND_EMAIL' } } });
    (snapshot.variables!.accountEmail!.default as { env: string }).env = 'CHANGED';
    expect(renamed.variables!.accountEmail!.default).toEqual({ env: 'STAGEHAND_EMAIL' });
    expect(removePlanVariable(renamed, 'accountEmail').variables).toBeUndefined();
  });

  it('adds and clears an independent case browser override', () => {
    const caseDraft = createBundledEditorDraft().cases['cases/landing-page.json']!;
    const updated = updateCaseBrowserSettings(caseDraft, { timeZone: 'UTC', viewport: { height: 1080, width: 1920 } });
    const cleared = updateCaseBrowserSettings(updated, undefined);
    expect(updated.settings).toEqual({ browser: { timeZone: 'UTC', viewport: { height: 1080, width: 1920 } } });
    expect(cleared.settings).toBeUndefined();
    expect(caseDraft.settings).toBeUndefined();
  });

  it('adds and clears an independent case timeout override', () => {
    const caseDraft = createBundledEditorDraft().cases['cases/landing-page.json']!;
    const updated = updateCaseTimeout(caseDraft, 5_000);
    const cleared = updateCaseTimeout(updated, undefined);
    expect(updated.settings).toEqual({ timeout: 5_000 });
    expect(cleared.settings).toBeUndefined();
    expect(caseDraft.settings).toBeUndefined();
  });

  it('retains unrelated case settings when clearing a browser override', () => {
    const caseDraft = { ...createBundledEditorDraft().cases['cases/landing-page.json']!, settings: { accessibility: { enabled: false }, browser: { timeZone: 'UTC' } } };
    expect(updateCaseBrowserSettings(caseDraft, undefined).settings).toEqual({ accessibility: { enabled: false } });
  });

  it('adds and clears an accessibility override without changing browser settings', () => {
    const caseDraft = { ...createBundledEditorDraft().cases['cases/landing-page.json']!, settings: { browser: { timeZone: 'UTC' } } };
    const updated = updateCaseAccessibilitySettings(caseDraft, { enabled: true, failOnViolation: false });
    const cleared = updateCaseAccessibilitySettings(updated, undefined);
    expect(updated.settings).toEqual({ accessibility: { enabled: true, failOnViolation: false }, browser: { timeZone: 'UTC' } });
    expect(cleared.settings).toEqual({ browser: { timeZone: 'UTC' } });
  });

  it('copies accessibility rule tags without sharing the selected array', () => {
    const draft = updatePlanAccessibilitySettings(createBundledPlanDraft(), { enabled: true, tags: ['wcag2a'] });
    const snapshot = copyPlanDraft(draft);
    snapshot.defaults.accessibility!.tags!.push('wcag2aa');
    expect(draft.defaults.accessibility!.tags).toEqual(['wcag2a']);
  });

  it('creates an independent plain snapshot for local recovery', () => {
    const draft = createBundledPlanDraft();
    const snapshot = copyPlanDraft(draft);
    snapshot.defaults.locale = 'fr-CA';
    snapshot.cases[0]!.path = 'cases/changed.json';
    expect(draft).toEqual(createBundledPlanDraft());
  });

  it('creates an independent plan and case-document bundle', () => {
    const draft = createBundledEditorDraft();
    const snapshot = copyEditorBundleDraft(draft);
    snapshot.plan.defaults.locale = 'fr-CA';
    snapshot.cases['cases/landing-page.json']!.id = 'changed';
    expect(draft).toEqual(createBundledEditorDraft());
  });

  it('copies plan variables and shared steps into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.plan.variables = { email: { default: 'author@example.com' } };
    draft.plan.sharedSteps = { signIn: [{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }] };
    const snapshot = copyEditorBundleDraft(draft);
    snapshot.plan.variables!.email!.default = 'changed@example.com';
    (snapshot.plan.sharedSteps!.signIn![0] as { url: string }).url = 'changed.example.com';
    expect(draft.plan.variables!.email!.default).toBe('author@example.com');
    expect((draft.plan.sharedSteps!.signIn![0] as { url: string }).url).toBe('example.com');
  });

  it('copies plan defaults and case browser overrides into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.settings = { browser: { timeZone: 'UTC', viewport: { height: 1080, width: 1920 } } };
    const snapshot = copyEditorBundleDraft(draft);
    snapshot.plan.defaults.browser!.viewport!.width = 1440;
    (snapshot.cases['cases/landing-page.json']!.settings!.browser as { viewport: { width: number } }).viewport.width = 1440;
    expect(draft.plan.defaults.browser!.viewport!.width).toBe(1280);
    expect((draft.cases['cases/landing-page.json']!.settings!.browser as { viewport: { width: number } }).viewport.width).toBe(1920);
  });

  it('copies nested Click locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'click', name: 'Click', locator: { name: 'Continue', role: 'button' } }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string } }).locator.name = 'Changed';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'click', name: 'Click', locator: { name: 'Continue', role: 'button' } }]);
  });

  it('copies Type text and nested locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'type', name: 'Type', locator: { name: 'Email', role: 'textbox' }, text: 'author@example.com' }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string }; text: string }).locator.name = 'Changed';
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { text: string }).text = 'changed@example.com';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'type', name: 'Type', locator: { name: 'Email', role: 'textbox' }, text: 'author@example.com' }]);
  });

  it('copies Fill value and nested locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'fill', name: 'Fill', locator: { name: 'Email', role: 'textbox' }, value: 'author@example.com' }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string }; value: string }).locator.name = 'Changed';
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { value: string }).value = 'changed@example.com';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'fill', name: 'Fill', locator: { name: 'Email', role: 'textbox' }, value: 'author@example.com' }]);
  });

  it('copies Select option label and nested locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'selectOption', name: 'Select option', label: 'Canada', locator: { name: 'Country', role: 'combobox' } }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { label: string; locator: { name: string } }).label = 'France';
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string } }).locator.name = 'Changed';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'selectOption', name: 'Select option', label: 'Canada', locator: { name: 'Country', role: 'combobox' } }]);
  });

  it('copies Assert text expected locale overrides and nested locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'assertText', name: 'Assert text', expected: { default: 'Welcome', locales: { 'fr-CA': 'Bienvenue' } }, locator: { name: 'Welcome', role: 'heading' } }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { expected: { default: string; locales: Record<string, string> }; locator: { name: string } }).expected.locales['fr-CA'] = 'Bonjour';
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string } }).locator.name = 'Changed';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'assertText', name: 'Assert text', expected: { default: 'Welcome', locales: { 'fr-CA': 'Bienvenue' } }, locator: { name: 'Welcome', role: 'heading' } }]);
  });

  it('copies Assert HTML expected locale overrides and nested locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'assertHtml', name: 'Assert HTML', expected: { default: '<strong>Welcome</strong>', locales: { 'fr-CA': '<strong>Bienvenue</strong>' } }, locator: { name: 'Welcome', role: 'heading' } }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { expected: { default: string; locales: Record<string, string> }; locator: { name: string } }).expected.locales['fr-CA'] = '<em>Bonjour</em>';
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string } }).locator.name = 'Changed';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'assertHtml', name: 'Assert HTML', expected: { default: '<strong>Welcome</strong>', locales: { 'fr-CA': '<strong>Bienvenue</strong>' } }, locator: { name: 'Welcome', role: 'heading' } }]);
  });

  it('copies Assert value expected locale overrides and nested locator data into an independent recovery snapshot', () => {
    const draft = createBundledEditorDraft();
    draft.cases['cases/landing-page.json']!.steps = [{ action: 'assertValue', name: 'Assert value', expected: { default: 'author@example.com', locales: { 'fr-CA': 'auteur@example.com' } }, locator: { name: 'Email', role: 'textbox' } }];
    const snapshot = copyEditorBundleDraft(draft);
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { expected: { default: string; locales: Record<string, string> }; locator: { name: string } }).expected.locales['fr-CA'] = 'modifie@example.com';
    (snapshot.cases['cases/landing-page.json']!.steps[0] as { locator: { name: string } }).locator.name = 'Changed';
    expect(draft.cases['cases/landing-page.json']!.steps).toEqual([{ action: 'assertValue', name: 'Assert value', expected: { default: 'author@example.com', locales: { 'fr-CA': 'auteur@example.com' } }, locator: { name: 'Email', role: 'textbox' } }]);
  });

  it('creates a new empty plan bundle with the supplied identifier', () => {
    expect(createEmptyEditorDraft('new-plan')).toEqual({
      cases: {},
      plan: {
        cases: [],
        defaults: {
          accessibility: { enabled: false, failOnViolation: false },
          browser: {
            headless: true,
            timeZone: 'America/Toronto',
            viewport: { height: 720, width: 1280 },
          },
          locale: 'en-CA',
        },
        id: 'new-plan',
        version: 1,
      },
    });
  });

  it('adds, updates, and removes case references without mutating the source', () => {
    const draft = createBundledPlanDraft();
    const added = addCaseReference(draft, '');
    const updated = updateCaseReference(added, 1, 'cases/second.json');
    expect(removeCaseReference(updated, 0).cases).toEqual([{ path: 'cases/second.json' }]);
    expect(draft.cases).toEqual([{ path: 'cases/landing-page.json' }]);
  });

  it('moves a case step without changing the source list', () => {
    const steps = [{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }, { action: 'click', name: 'Click', locator: { role: 'button' } }];
    expect(moveCaseStep(steps, 1, 0)).toEqual([{ action: 'click', name: 'Click', locator: { role: 'button' } }, { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }]);
    expect(moveCaseStep(steps, 0, 2)).toEqual(steps);
    expect(steps).toEqual([{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }, { action: 'click', name: 'Click', locator: { role: 'button' } }]);
  });

  it('clones a complete step independently, including nested references and settings', () => {
    const step = { action: 'assertValue', name: 'Assert value', locator: { role: 'textbox' }, expected: { default: '{{input}}', locales: { 'fr-CA': 'bonjour' } }, associatedLabel: { default: 'Name' }, before: [{ delay: 250 }], after: [{ waitForState: 'load' }], timeout: 5000, soft: true };
    const steps = [step];
    const cloned = cloneCaseStep(steps, 0);
    expect(cloned).toEqual([step, step]);
    const copied = cloned[1] as typeof step;
    copied.expected.default = '{{changed}}';
    copied.expected.locales['fr-CA'] = 'changé';
    copied.before[0]!.delay = 100;
    expect(step.expected.default).toBe('{{input}}');
    expect(step.expected.locales['fr-CA']).toBe('bonjour');
    expect(step.before[0]!.delay).toBe(250);
    expect(cloneCaseStep(steps, -1)).toBe(steps);
    expect(cloneCaseStep(steps, 1)).toBe(steps);
  });

  it('updates and clears a case step timeout without changing the source list', () => {
    const steps = [{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }, { action: 'click', name: 'Click', locator: { role: 'button' } }];
    const withTimeout = updateCaseStepTimeout(steps, 0, 5_000);
    expect(withTimeout).toEqual([{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com', timeout: 5_000 }, { action: 'click', name: 'Click', locator: { role: 'button' } }]);
    expect(updateCaseStepTimeout(withTimeout, 0, '')).toEqual(steps);
    expect(steps).toEqual([{ action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }, { action: 'click', name: 'Click', locator: { role: 'button' } }]);
  });

  it('updates assertion soft behaviour without storing the hard default', () => {
    const steps = [
      { action: 'assertText', name: 'Assert text', expected: { default: 'Welcome' }, locator: { role: 'heading' } },
      { action: 'assertHtml', name: 'Assert HTML', expected: { default: '<h1>Welcome</h1>' }, locator: { role: 'heading' }, soft: true },
      { action: 'assertValue', name: 'Assert value', expected: { default: 'author@example.com' }, locator: { role: 'textbox' }, soft: true },
      { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' },
    ];
    const softText = updateCaseAssertionSoft(steps, 0, true);
    const hardHtml = updateCaseAssertionSoft(softText, 1, false);
    expect(hardHtml).toEqual([
      { action: 'assertText', name: 'Assert text', expected: { default: 'Welcome' }, locator: { role: 'heading' }, soft: true },
      { action: 'assertHtml', name: 'Assert HTML', expected: { default: '<h1>Welcome</h1>' }, locator: { role: 'heading' } },
      { action: 'assertValue', name: 'Assert value', expected: { default: 'author@example.com' }, locator: { role: 'textbox' }, soft: true },
      { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' },
    ]);
    expect(updateCaseAssertionSoft(hardHtml, 3, true)).toEqual(hardHtml);
    expect(steps).toEqual([
      { action: 'assertText', name: 'Assert text', expected: { default: 'Welcome' }, locator: { role: 'heading' } },
      { action: 'assertHtml', name: 'Assert HTML', expected: { default: '<h1>Welcome</h1>' }, locator: { role: 'heading' }, soft: true },
      { action: 'assertValue', name: 'Assert value', expected: { default: 'author@example.com' }, locator: { role: 'textbox' }, soft: true },
      { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' },
    ]);
  });

  it('updates interaction scrolling without storing the enabled default', () => {
    const steps = [{ action: 'click', name: 'Click', locator: { role: 'button' } }, { action: 'fill', name: 'Fill', locator: { role: 'textbox' }, value: 'Name' }, { action: 'selectOption', name: 'Select option', label: 'Canada', locator: { role: 'combobox' } }, { action: 'type', name: 'Type', locator: { role: 'textbox' }, text: 'Name' }, { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }];
    const disabled = updateCaseInteractionScrollIntoView(steps, 1, false);
    expect(disabled[1]).toEqual({ action: 'fill', name: 'Fill', locator: { role: 'textbox' }, scrollIntoView: false, value: 'Name' });
    expect(updateCaseInteractionScrollIntoView(disabled, 1, true)).toEqual(steps);
    expect(updateCaseInteractionScrollIntoView(steps, 4, false)).toEqual(steps);
    expect(steps[1]).toEqual({ action: 'fill', name: 'Fill', locator: { role: 'textbox' }, value: 'Name' });
  });

  it('updates and clears a wait list on every waitable step without changing its source data', () => {
    const steps = [{ action: 'click', name: 'Click', after: [{ delay: 20 }], locator: { role: 'button' } }, { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }, { action: 'assertText', name: 'Assert text', expected: { default: 'Welcome' }, locator: { role: 'heading' } }, { action: 'assertHtml', name: 'Assert HTML', expected: { default: '<h1>Welcome</h1>' }, locator: { role: 'main' } }, { action: 'assertValue', name: 'Assert value', expected: { default: 'tester@example.test' }, locator: { role: 'textbox' } }];
    const before = [{ timeout: 2_000, waitFor: { name: 'Continue', role: 'button' } }];
    const updated = updateCaseStepWaitList(steps, 0, 'before', before);
    expect(updated).toEqual([{ action: 'click', name: 'Click', after: [{ delay: 20 }], before, locator: { role: 'button' } }, ...steps.slice(1)]);
    expect(updated[0]).not.toBe(steps[0]);
    expect((updated[0] as { before: unknown[] }).before).not.toBe(before);
    expect(updateCaseStepWaitList(updated, 0, 'before', [])).toEqual(steps);
    for (const index of [1, 2, 3, 4]) {
      expect(updateCaseStepWaitList(steps, index, 'after', [{ delay: 10 }])[index]).toMatchObject({ after: [{ delay: 10 }] });
    }
    expect(steps).toEqual([{ action: 'click', name: 'Click', after: [{ delay: 20 }], locator: { role: 'button' } }, { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.com' }, { action: 'assertText', name: 'Assert text', expected: { default: 'Welcome' }, locator: { role: 'heading' } }, { action: 'assertHtml', name: 'Assert HTML', expected: { default: '<h1>Welcome</h1>' }, locator: { role: 'main' } }, { action: 'assertValue', name: 'Assert value', expected: { default: 'tester@example.test' }, locator: { role: 'textbox' } }]);
  });

  it('moves a case reference without changing the source draft', () => {
    const draft = addCaseReference(createBundledPlanDraft(), 'cases/second.json');
    expect(moveCaseReference(draft, 1, 0).cases).toEqual([{ path: 'cases/second.json' }, { path: 'cases/landing-page.json' }]);
    expect(moveCaseReference(draft, 0, 2)).toEqual(draft);
    expect(draft.cases).toEqual([{ path: 'cases/landing-page.json' }, { path: 'cases/second.json' }]);
  });
});
