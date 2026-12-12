import { describe, expect, it } from 'vitest';
import { hasInnerTextCondition } from './locatorConditionService';

describe('inner-text locator editing boundary', () => {
  it('identifies conditioned Step targets without treating ordinary locators as conditioned', () => {
    expect(hasInnerTextCondition({ locator: { css: '.item', innerText: 'Hello' } })).toBe(true);
    expect(hasInnerTextCondition({ locator: { xpath: '//button', innerText: 'Hello' } })).toBe(true);
    expect(hasInnerTextCondition({ locator: { css: '.item' } })).toBe(false);
    expect(hasInnerTextCondition({ locator: null })).toBe(false);
  });
});
