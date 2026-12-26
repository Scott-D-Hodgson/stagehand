import assert from 'node:assert/strict';
import test from 'node:test';
import { parseVariableTemplate } from '../dist/index.js';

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
