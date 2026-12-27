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
    expect(hasUnsupportedInnerTextCondition({ action: 'click', name: 'Click', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'click', name: 'Click', locator: { xpath: '//button', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'fill', name: 'Fill', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'type', name: 'Type', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'type', name: 'Type', locator: { xpath: '//input', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'selectOption', name: 'Select option', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'selectOption', name: 'Select option', locator: { xpath: '//select', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertText', name: 'Assert text', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertText', name: 'Assert text', locator: { xpath: '//h1', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertHtml', name: 'Assert HTML', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertHtml', name: 'Assert HTML', locator: { xpath: '//div', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertValue', name: 'Assert value', locator: { css: '.item', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertValue', name: 'Assert value', locator: { xpath: '//input', innerText: 'Hello' } })).toBe(false);
    expect(hasUnsupportedInnerTextCondition({ action: 'assertValue', name: 'Assert value', locator: { css: '.item', innerText: 5 } })).toBe(true);
    expect(hasUnsupportedInnerTextCondition({ action: 'click', name: 'Click', locator: { css: '.item', innerText: 5 } })).toBe(true);
    expect(hasUnsupportedInnerTextCondition({ action: 'click', name: 'Click', locator: { role: 'button', innerText: 'Hello' } })).toBe(true);
  });
});
