import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveLocatorTemplate } from '../dist/index.js';

const options = { locale: 'en-CA', planVariables: { office: { default: 'North' }, secret: { default: { env: 'SYNTHETIC_SECRET' } } } };

test('escapes CSS variables within quoted strings and preserves literals', () => {
  const result = resolveLocatorTemplate({ ...options, locator: { css: '[data-office="{{office}}"]', innerText: 'Reserve {{office}}' } });
  assert.equal(result.resolved, true);
  assert.deepEqual(result.locator, { css: '[data-office="\\4e \\6f \\72 \\74 \\68 "]', innerText: 'Reserve North' });
  const hostile = resolveLocatorTemplate({ ...options, planVariables: { office: { default: '"] * , [x="' } }, locator: { css: '[data-office="{{office}}"]' } });
  assert.equal(hostile.resolved, true);
  assert.equal(hostile.locator.css, '[data-office="\\22 \\5d \\20 \\2a \\20 \\2c \\20 \\5b \\78 \\3d \\22 "]');
});

test('rejects CSS tokens outside quoted strings, in comments, and following an escape', () => {
  for (const css of ['.{{office}}', '/* "{{office}}" */ button', '[data-name="\\{{office}}"]']) {
    const result = resolveLocatorTemplate({ ...options, locator: { css } });
    assert.equal(result.resolved, false, css);
    assert.equal(result.field, 'css');
    assert.equal(result.reason, 'unsupportedLocatorTemplate');
  }
});

test('supports multiple CSS substitutions and Unicode while rejecting invalid scalar values', () => {
  const variables = { first: { default: '😀' }, second: { default: 'line\nend' } };
  const result = resolveLocatorTemplate({ ...options, planVariables: variables, locator: { css: `[data-v='{{first}}:{{second}}']` } });
  assert.equal(result.resolved, true);
  assert.equal(result.locator.css, `[data-v='\\1f600 :\\6c \\69 \\6e \\65 \\a \\65 \\6e \\64 ']`);
  const invalid = resolveLocatorTemplate({ ...options, planVariables: { office: { default: '\ud800' } }, locator: { xpath: `//*[@x='{{office}}']` } });
  assert.equal(invalid.reason, 'unsupportedLocatorTemplate');
});

test('builds safe XPath expressions for mixed values and both quote types', () => {
  const result = resolveLocatorTemplate({ ...options, planVariables: { office: { default: `O'Reilly "North"` } }, locator: { xpath: `//button[@data-name='Room {{office}}']` } });
  assert.equal(result.resolved, true);
  assert.equal(result.locator.xpath, `//button[@data-name=concat('Room ', concat('O', "'", 'Reilly "North"'), '')]`);
  assert.equal(resolveLocatorTemplate({ ...options, locator: { xpath: '//{{office}}' } }).reason, 'unsupportedLocatorTemplate');
});

test('resolves Role names, Labels, and inner text but leaves Role identifiers unchanged', () => {
  assert.deepEqual(resolveLocatorTemplate({ ...options, locator: { role: 'button', name: 'Reserve {{office}}' } }).locator, { role: 'button', name: 'Reserve North' });
  assert.deepEqual(resolveLocatorTemplate({ ...options, locator: { label: '{{office}}' } }).locator, { label: 'North' });
  assert.deepEqual(resolveLocatorTemplate({ ...options, locator: { xpath: '//button', innerText: '{{office}}' } }).locator, { xpath: '//button', innerText: 'North' });
  const role = resolveLocatorTemplate({ ...options, locator: { role: '{{office}}' } });
  assert.equal(role.reason, 'unsupportedLocatorTemplate');
  assert.equal(role.field, 'role');
});

test('rejects protected, unknown, malformed, and unrepresentable locator values', () => {
  for (const locator of [{ css: '[data-v="{{secret}}"]' }, { xpath: `//*[@x='{{secret}}']` }, { role: 'button', name: '{{secret}}' }, { label: '{{secret}}' }, { css: 'button', innerText: '{{secret}}' }]) {
    const result = resolveLocatorTemplate({ ...options, locator });
    assert.equal(result.resolved, false);
    assert.equal(result.reason, 'protectedValueForbidden');
    assert.equal('locator' in result, false);
  }
  assert.equal(resolveLocatorTemplate({ ...options, locator: { label: '{{unknown}}' } }).reason, 'missingVariable');
  assert.equal(resolveLocatorTemplate({ ...options, locator: { label: '{{' } }).reason, 'invalidTemplate');
  assert.equal(resolveLocatorTemplate({ ...options, planVariables: { office: { default: '\0' } }, locator: { css: '[data-v="{{office}}"]' } }).reason, 'unsupportedLocatorTemplate');
});
