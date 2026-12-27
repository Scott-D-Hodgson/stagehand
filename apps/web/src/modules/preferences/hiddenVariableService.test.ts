import { describe, expect, it } from 'vitest';
import { previewVariableTemplate, previewVariableTemplateParts } from './hiddenVariableService';

describe('safe variable template previews', () => {
  const planVariables = {
    room: { default: 'desk', locales: { 'fr-CA': 'bureau' } },
    secret: { default: { env: 'SYNTHETIC_SECRET' } },
  };
  const messages = { redacted: '[redacted]', unavailable: (name: string) => `[missing: ${name}]` };

  it('resolves mixed values using the selected locale and preserves escaped tokens', () => {
    const text = '[data-room="{{room}}"] {{secret}} {{{{literal}}}}';
    expect(previewVariableTemplate({ ...messages, text, context: { locale: 'en-CA', planVariables } })).toBe('[data-room="desk"] [redacted] {{literal}}');
    expect(previewVariableTemplate({ ...messages, text, context: { locale: 'fr-CA', planVariables } })).toBe('[data-room="bureau"] [redacted] {{literal}}');
  });

  it('uses the effective step variable and identifies missing values safely', () => {
    const context = { locale: 'fr-CA', planVariables, step: { variables: { room: { default: 'local', locales: { 'fr-CA': 'locale' } } } } };
    expect(previewVariableTemplate({ ...messages, text: '{{room}} / {{missing}}', context })).toBe('locale / [missing: missing]');
    expect(previewVariableTemplate({ ...messages, text: '{{secret}}' })).toBe('[missing: secret]');
  });

  it('retains each variable name for localized, protected, missing, and repeated values', () => {
    const context = { locale: 'fr-CA', planVariables };
    expect(previewVariableTemplateParts({ ...messages, text: '{{room}} / {{secret}} / {{room}} / {{missing}}', context })).toEqual([
      { kind: 'variable', name: 'room', value: 'bureau', locale: 'fr-CA' },
      { kind: 'text', value: ' / ' },
      { kind: 'variable', name: 'secret', value: '[redacted]' },
      { kind: 'text', value: ' / ' },
      { kind: 'variable', name: 'room', value: 'bureau', locale: 'fr-CA' },
      { kind: 'text', value: ' / ' },
      { kind: 'variable', name: 'missing', value: '[missing: missing]' },
    ]);
    expect(previewVariableTemplateParts({ ...messages, text: '{{{{room}}}}', context })).toEqual([{ kind: 'text', value: '{{room}}' }]);
  });
});
