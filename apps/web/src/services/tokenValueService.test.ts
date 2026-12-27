import { describe, expect, it } from 'vitest';
import { containsVariableToken, findVariableCompletion, wholeTokenName } from './tokenValueService';

describe('whole token detection', () => {
  it('distinguishes a single variable token from escaped and mixed text', () => {
    expect(wholeTokenName('{{office}}')).toBe('office');
    expect(wholeTokenName('{{{{office}}}}')).toBeUndefined();
    expect(wholeTokenName('Office {{office}}')).toBeUndefined();
    expect(wholeTokenName('{{office}}{{other}}')).toBeUndefined();
    expect(wholeTokenName('{{}}')).toBeUndefined();
    expect(containsVariableToken('Office {{office}}')).toBe(true);
    expect(containsVariableToken('{{{{office}}}}')).toBe(false);
  });

});

describe('variable completion', () => {
  it('suggests the first matching name and preserves surrounding text', () => {
    const names = ['text', 'variable', 'version'];
    expect(findVariableCompletion('{{', 2, names)).toBe('text}}');
    expect(findVariableCompletion('{{v', 3, names)).toBe('ariable}}');
    expect(findVariableCompletion('before {{v after', 10, names)).toBe('ariable}}');
    expect(findVariableCompletion('{{variable', 10, names)).toBe('}}');
    expect(findVariableCompletion('{{z', 3, names)).toBeUndefined();
  });

  it('does not complete escaped, closed, or malformed tokens', () => {
    const names = ['text'];
    expect(findVariableCompletion('{{{{', 4, names)).toBeUndefined();
    expect(findVariableCompletion('{{text}}', 8, names)).toBeUndefined();
    expect(findVariableCompletion('{{{', 3, names)).toBeUndefined();
    expect(findVariableCompletion('{{}}', 2, names)).toBeUndefined();
  });
});
