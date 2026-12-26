import assert from 'node:assert/strict';
import test from 'node:test';
import { parseVariableTemplate, resolveVariableTemplate } from '../dist/index.js';

test('parses mixed text, repeated case-sensitive names, and literal single braces', () => {
  assert.deepEqual(parseVariableTemplate('Cost $25 {x}: {{office}} / {{Office}} / {{office}}'), {
    valid: true,
    parts: [
      { kind: 'text', value: 'Cost $25 {x}: ' },
      { kind: 'variable', name: 'office', offset: 14 },
      { kind: 'text', value: ' / ' },
      { kind: 'variable', name: 'Office', offset: 27 },
      { kind: 'text', value: ' / ' },
      { kind: 'variable', name: 'office', offset: 40 },
    ],
  });
});

test('unescapes doubled delimiters without interpreting their contents', () => {
  assert.deepEqual(parseVariableTemplate('{{{{office}}}} and {{office}}'), {
    valid: true,
    parts: [{ kind: 'text', value: '{{office}} and ' }, { kind: 'variable', name: 'office', offset: 19 }],
  });
  assert.deepEqual(parseVariableTemplate(''), { valid: true, parts: [] });
  assert.deepEqual(parseVariableTemplate('{{{{'), { valid: true, parts: [{ kind: 'text', value: '{{' }] });
});

test('rejects malformed tokens with offsets', () => {
  for (const [input, offset] of [['x {{', 2], ['{{}}', 0], ['x }}', 2], ['{{a{b}}', 0], ['{{a}b}}', 0], ['{{a {{b}}', 0]]) {
    const result = parseVariableTemplate(input);
    assert.equal(result.valid, false, input);
    assert.equal(result.offset, offset, input);
  }
});

test('preserves existing non-empty names exactly, including whitespace and punctuation', () => {
  assert.deepEqual(parseVariableTemplate('{{ a-b.c }}'), { valid: true, parts: [{ kind: 'variable', name: ' a-b.c ', offset: 0 }] });
});

test('resolves mixed and repeated tokens with scope precedence and locale values', () => {
  const result = resolveVariableTemplate({
    template: 'Hello {{name}} {{count}} {{enabled}} {{name}}', locale: 'fr-CA', protectedValuePolicy: 'forbid',
    planVariables: { name: { default: 'plan' }, count: { default: 3 }, enabled: { default: true } },
    caseVariables: { name: { default: 'case' } }, dataSetVariables: { name: { default: 'dataset' } },
    stepVariables: { name: { default: 'step', locales: { 'fr-CA': 'étape' } } },
  });
  assert.equal(result.resolved, true);
  assert.equal(result.value, 'Hello étape 3 true étape');
  assert.deepEqual(result.protectedValues, []);
  assert.deepEqual(result.parts.filter((part) => part.kind === 'variable').map((part) => part.name), ['name', 'count', 'enabled', 'name']);
});

test('uses the fixed run date and does not recursively resolve variable values', () => {
  const result = resolveVariableTemplate({
    template: '{{date}} {{{{literal}}}} {{text}}', locale: 'fr-CA', today: '2026-12-01', protectedValuePolicy: 'forbid',
    planVariables: { date: { type: 'date', base: 'today', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } }, text: { default: '{{other}}' } },
  });
  assert.equal(result.resolved, true);
  assert.equal(result.value, '2026-12-30 {{literal}} {{other}}');
});

test('selects the narrowest available definition and uses its locale fallback', () => {
  const options = { template: '{{name}}', locale: 'fr-CA', protectedValuePolicy: 'forbid', planVariables: { name: { default: 'plan', locales: { 'fr-CA': 'plan-fr' } } }, caseVariables: { name: { default: 'case' } }, dataSetVariables: { name: { default: 'dataset' } } };
  assert.equal(resolveVariableTemplate(options).value, 'dataset');
  assert.equal(resolveVariableTemplate({ ...options, dataSetVariables: {} }).value, 'case');
  assert.equal(resolveVariableTemplate({ ...options, dataSetVariables: {}, caseVariables: {} }).value, 'plan-fr');
  assert.equal(resolveVariableTemplate({ ...options, template: 'ordinary text' }).value, 'ordinary text');
});

test('returns actionable token errors without a partial resolved value', () => {
  const options = { locale: 'en-CA', protectedValuePolicy: 'forbid', planVariables: { present: { default: 'private text' } } };
  const missing = resolveVariableTemplate({ ...options, template: '{{present}} {{missing}}' });
  assert.equal(missing.resolved, false);
  assert.equal(missing.reason, 'missingVariable');
  assert.equal(missing.variableName, 'missing');
  assert.equal(missing.offset, 12);
  assert.equal('value' in missing, false);
  assert.equal(JSON.stringify(missing).includes('private text'), false);
  assert.equal(resolveVariableTemplate({ ...options, template: 'bad {{' }).reason, 'invalidTemplate');
  assert.equal(resolveVariableTemplate({ ...options, template: '{{present}}', locale: 'invalid locale' }).reason, 'invalidLocale');
  assert.equal(resolveVariableTemplate({ ...options, template: '{{date}}', planVariables: { date: { type: 'date', base: 'today', format: 'yyyy-MM-dd' } } }).reason, 'missingRunDate');
});

test('forbids protected values before accessing the environment and tracks allowed values', () => {
  const options = { template: 'Value: {{secret}} / {{secret}}', locale: 'en-CA', planVariables: { secret: { default: { env: 'SYNTHETIC_SECRET' } } } };
  const forbidden = resolveVariableTemplate({ ...options, protectedValuePolicy: 'forbid', environment: new Proxy({}, { getOwnPropertyDescriptor() { throw new Error('must not read environment'); } }) });
  assert.equal(forbidden.resolved, false);
  assert.equal(forbidden.reason, 'protectedValueForbidden');
  const missing = resolveVariableTemplate({ ...options, protectedValuePolicy: 'allow' });
  assert.equal(missing.reason, 'missingEnvironmentVariable');
  const allowed = resolveVariableTemplate({ ...options, protectedValuePolicy: 'allow', environment: { SYNTHETIC_SECRET: 'example-secret' } });
  assert.equal(allowed.value, 'Value: example-secret / example-secret');
  assert.deepEqual(allowed.protectedValues, ['example-secret']);
  assert.equal(allowed.parts.filter((part) => part.kind === 'variable').every((part) => part.protected), true);
  const empty = resolveVariableTemplate({ ...options, protectedValuePolicy: 'allow', environment: { SYNTHETIC_SECRET: '' } });
  assert.equal(empty.resolved, true);
  assert.deepEqual(empty.protectedValues, ['']);
});
