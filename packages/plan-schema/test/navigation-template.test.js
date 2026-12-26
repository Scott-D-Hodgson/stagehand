import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveNavigationTemplate } from '../dist/index.js';

const options = { protocol: 'https://', locale: 'en-CA', planVariables: { host: { default: 'example.test' }, part: { default: 'A/B?x=1#frag &%' }, secret: { default: { env: 'SYNTHETIC_SECRET' } } } };

test('encodes path, query and fragment variables as individual components', () => {
  const result = resolveNavigationTemplate({ ...options, address: '{{host}}:8443/book/{{part}}?search={{part}}#{{part}}' });
  assert.deepEqual(result, { resolved: true, address: 'example.test:8443/book/A%2FB%3Fx%3D1%23frag%20%26%25?search=A%2FB%3Fx%3D1%23frag%20%26%25#A%2FB%3Fx%3D1%23frag%20%26%25', url: 'https://example.test:8443/book/A%2FB%3Fx%3D1%23frag%20%26%25?search=A%2FB%3Fx%3D1%23frag%20%26%25#A%2FB%3Fx%3D1%23frag%20%26%25' });
});

test('resolves dates and scope/locale values without recursively interpreting tokens', () => {
  const result = resolveNavigationTemplate({ ...options, address: 'example.test/{{date}}/{{name}}', locale: 'fr-CA', today: '2026-12-01', planVariables: { date: { type: 'date', base: 'today', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } }, name: { default: 'plan' } }, caseVariables: { name: { default: '{{notAToken}}' } } });
  assert.equal(result.resolved, true);
  assert.equal(result.address, 'example.test/2026-12-30/%7B%7BnotAToken%7D%7D');
});

test('restricts interpolated hostnames to a whole valid ASCII host', () => {
  for (const address of ['sub.{{host}}', '{{host}}.example.test', 'example.test:{{host}}', '{{host}}@example.test']) {
    assert.equal(resolveNavigationTemplate({ ...options, address }).reason, 'unsupportedHostnameTemplate', address);
  }
  for (const value of ['example.test/path', 'user@example.test', 'https://example.test', 'example.test:123', 'bad..host', '-bad.test', '127.1']) {
    assert.equal(resolveNavigationTemplate({ ...options, address: '{{host}}', planVariables: { host: { default: value } } }).reason, 'unsupportedHostnameTemplate', value);
  }
});

test('rejects protected tokens everywhere without returning partial values', () => {
  for (const address of ['{{secret}}', 'example.test/{{secret}}', 'example.test/?x={{secret}}', 'example.test/#{{secret}}']) {
    const result = resolveNavigationTemplate({ ...options, address });
    assert.equal(result.reason, 'protectedValueForbidden', address);
    assert.equal('address' in result, false);
  }
});

test('rejects malformed inputs, percent escape boundaries and token-created dot segments', () => {
  for (const address of ['https://example.test', 'example.test/a b', 'user:pass@example.test', 'example.test/\\other']) {
    assert.equal(resolveNavigationTemplate({ ...options, address }).reason, 'invalidAddress', address);
  }
  for (const address of ['example.test/%{{part}}', 'example.test/?x=%2{{part}}']) {
    assert.equal(resolveNavigationTemplate({ ...options, address }).reason, 'invalidComponent', address);
  }
  for (const value of ['.', '..']) {
    assert.equal(resolveNavigationTemplate({ ...options, address: 'example.test/{{part}}/next', planVariables: { part: { default: value } } }).reason, 'invalidComponent', value);
  }
  assert.equal(resolveNavigationTemplate({ ...options, address: 'example.test/{{missing}}' }).reason, 'missingVariable');
  assert.equal(resolveNavigationTemplate({ ...options, address: 'example.test/{{' }).reason, 'invalidTemplate');
  assert.equal(resolveNavigationTemplate({ ...options, address: 'example.test', protocol: 'ftp://' }).reason, 'invalidProtocol');
});
