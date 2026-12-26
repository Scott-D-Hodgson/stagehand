import { describe, expect, it } from 'vitest';
import { countCaseSteps } from './sharedStepsService';

describe('countCaseSteps', () => {
  it('counts ordinary steps without displaying an expanded count', () => {
    expect(countCaseSteps([{ action: 'click' }, { action: 'type' }], {})).toEqual({ authored: 2, hasSharedReferences: false });
  });

  it('counts every shared reference as its expanded group', () => {
    const steps = [...Array.from({ length: 7 }, () => ({ action: 'click' })), { action: 'sharedSteps', id: 'one' }, { action: 'sharedSteps', id: 'two' }];
    const groups = { one: [{ action: 'type' }, { action: 'click' }], two: [{ action: 'click' }, { action: 'navigate' }] };
    expect(countCaseSteps(steps, groups)).toEqual({ authored: 9, expanded: 11, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps', id: 'one' }, { action: 'sharedSteps', id: 'one' }], groups)).toEqual({ authored: 2, expanded: 4, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'click' }, { action: 'sharedSteps', id: 'empty' }], { empty: [] })).toEqual({ authored: 2, expanded: 1, hasSharedReferences: true });
  });

  it('does not report an expanded count for unresolved or unsupported groups', () => {
    expect(countCaseSteps([{ action: 'sharedSteps', id: 'missing' }], {})).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps' }], {})).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps', id: 'nested' }], { nested: [{ action: 'sharedSteps', id: 'other' }] })).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps', id: 'bad' }], { bad: [null] })).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([null, { action: 'sharedSteps', id: 'empty' }], { empty: [] })).toEqual({ authored: 2, hasSharedReferences: true });
  });
});
