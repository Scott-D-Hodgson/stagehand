import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareCase, prepareCaseSharedSteps, prepareTokenStep, validateCase } from '../dist/index.js';

test('prepares mixed field, locator, and wait tokens using Step scope without mutation', () => {
  const step = { action: 'fill', name: 'Fill', description: 'Fill', variables: { office: { default: 'Step' } }, locator: { label: 'Office {{office}}' }, value: 'Book {{office}}', before: [{ waitFor: { css: '[data-office="{{office}}"]' } }] };
  const result = prepareTokenStep({ step, stepIndex: 2, locale: 'en-CA', planVariables: { office: { default: 'Plan' } } });
  assert.equal(result.prepared, true);
  assert.equal(result.step.value, 'Book Step');
  assert.equal(result.step.locator.label, 'Office Step');
  assert.equal(result.step.before[0].waitFor.css, '[data-office="\\53 \\74 \\65 \\70 "]');
  assert.equal(step.locator.label, 'Office {{office}}');
  assert.equal(step.before[0].waitFor.css, '[data-office="{{office}}"]');
});

test('resolves localized assertions and protects environment values', () => {
  const step = { action: 'assertValue', name: 'Assert value', locator: { role: 'textbox' }, expected: { default: 'Default', locales: { 'fr-CA': 'Bonjour {{name}}' } }, associatedLabel: { default: '{{secret}}' } };
  const result = prepareTokenStep({ step, stepIndex: 0, locale: 'fr-CA', planVariables: { name: { default: 'Jane' }, secret: { default: { env: 'SYNTHETIC_SECRET' } } }, environment: { SYNTHETIC_SECRET: 'hidden-value' } });
  assert.equal(result.prepared, true);
  assert.deepEqual(result.step.expected, { default: 'Bonjour Jane' });
  assert.deepEqual(result.step.associatedLabel, { default: 'hidden-value' });
  assert.deepEqual(result.protectedValues, ['hidden-value']);
});

test('reports URL and nested wait locator failures without exposing secrets', () => {
  const planVariables = { secret: { default: { env: 'SYNTHETIC_SECRET' } } };
  const wait = prepareTokenStep({ step: { action: 'click', name: 'Click', locator: { role: 'button' }, after: [{ waitFor: { label: '{{secret}}' } }] }, stepIndex: 3, locale: 'en-CA', planVariables, environment: { SYNTHETIC_SECRET: 'hidden-value' } });
  assert.equal(wait.prepared, false);
  assert.equal(wait.path, '/steps/3/after/0/waitFor/label');
  assert.equal(wait.reason, 'protectedValueForbidden');
  assert.equal(JSON.stringify(wait).includes('hidden-value'), false);
  const navigation = prepareTokenStep({ step: { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.test/{{secret}}' }, stepIndex: 1, locale: 'en-CA', planVariables, environment: { SYNTHETIC_SECRET: 'hidden-value' } });
  assert.equal(navigation.path, '/steps/1/url');
  assert.equal(navigation.reason, 'protectedValueForbidden');
});

test('prepares Navigate path tokens and reports missing literal field references', () => {
  const navigation = prepareTokenStep({ step: { action: 'navigate', name: 'Navigate', protocol: 'https://', url: 'example.test/{{item}}' }, stepIndex: 0, locale: 'en-CA', planVariables: { item: { default: 'a/b' } } });
  assert.equal(navigation.step.url, 'example.test/a%2Fb');
  const missing = prepareTokenStep({ step: { action: 'type', name: 'Type', text: '{{missing}}' }, stepIndex: 4, locale: 'en-CA' });
  assert.equal(missing.path, '/steps/4/text');
  assert.equal(missing.reason, 'missingVariable');
});

test('accepts a tokenized host and prepares a full Case through the existing preflight', () => {
  const caseFile = { version: 1, id: 'example', steps: [{ action: 'navigate', name: 'Navigate', description: 'Navigate', protocol: 'https://', url: '{{host}}/book/{{office}}' }, { action: 'fill', name: 'Fill', description: 'Fill', locator: { label: 'Office {{office}}' }, value: 'Reserve {{office}}' }] };
  const variables = { host: { default: 'example.test' }, office: { default: 'North' } };
  assert.equal(validateCase(caseFile).valid, true);
  const prepared = prepareCase({ case: caseFile, locale: 'en-CA', planVariables: variables });
  assert.equal(prepared.prepared, true);
  assert.equal(prepared.case.steps[0].url, 'example.test/book/North');
  assert.equal(prepared.case.steps[1].locator.label, 'Office North');
  assert.equal(prepared.case.steps[1].value, 'Reserve North');
  assert.equal(caseFile.steps[0].url, '{{host}}/book/{{office}}');
});

test('preflight identifies token errors in expanded shared Steps and forbids protected URLs', () => {
  const result = prepareCaseSharedSteps({ case: { version: 1, id: 'example', steps: [{ action: 'sharedSteps', name: 'Shared Steps', description: 'Use group', id: 'flow' }] }, locale: 'en-CA', sharedSteps: { flow: [{ action: 'click', name: 'Click', description: 'Click', locator: { label: '{{missing}}' } }] } });
  assert.equal(result.prepared, false);
  assert.equal(result.path, '/sharedSteps/flow/0/locator/label');
  assert.equal(result.reason, 'missingVariable');
  const secret = prepareCase({ case: { version: 1, id: 'example', steps: [{ action: 'navigate', name: 'Navigate', description: 'Navigate', protocol: 'https://', url: 'example.test/{{secret}}' }] }, locale: 'en-CA', planVariables: { secret: { default: { env: 'SYNTHETIC_SECRET' } } }, environment: { SYNTHETIC_SECRET: 'not-a-real-secret' } });
  assert.equal(secret.prepared, false);
  assert.equal(secret.path, '/steps/0/url');
  assert.equal(JSON.stringify(secret).includes('not-a-real-secret'), false);
});
