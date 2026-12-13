import { describe, expect, it } from 'vitest';
import { hasInnerTextCondition, hasUnsupportedInnerTextCondition } from './locatorConditionService';

describe('inner-text locator editing boundary', () => {
  it('identifies conditioned Step targets without treating ordinary locators as conditioned', () => {
    expect(hasInnerTextCondition({ locator: { css: '.item', innerText: 'Hello' } })).toBe(true);
    expect(hasInnerTextCondition({ locator: { xpath: '//button', innerText: 'Hello' } })).toBe(true);
    expect(hasInnerTextCondition({ locator: { css: '.item' } })).toBe(false);
    expect(hasInnerTextCondition({ locator: null })).toBe(false);
  });

  it('allows supported action conditions while protecting other or malformed conditions', () => {
    expect(hasUnsupportedInnerTextCondition({ action: 'click', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'click', locator: { xpath: '//button', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'fill', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'type', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'type', locator: { xpath: '//input', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'selectOption', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'selectOption', locator: { xpath: '//select', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertText', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertText', locator: { xpath: '//h1', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertHtml', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertHtml', locator: { xpath: '//div', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertValue', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertValue', locator: { xpath: '//input', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertValue', locator: { css: '.item', innerText: 5 } })).toBe(true);
    expect(hasUnsupportedInnerTextCondition({ action: 'click', locator: { css: '.item', innerText: 5 } })).toBe(true);
    expect(hasUnsupportedInnerTextCondition({ action: 'click', locator: { role: 'button', innerText: 'Hello' } })).toBe(true);
  });
});
