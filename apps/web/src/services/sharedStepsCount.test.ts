import { describe, expect, it } from 'vitest';
import { countCaseSteps } from './sharedStepsService';

describe('countCaseSteps', () => {
  it('counts ordinary steps without displaying an expanded count', () => {
    expect(countCaseSteps([{ action: 'click' }, { action: 'type' }], {})).toEqual({ authored: 2, hasSharedReferences: false });
  });

  it('counts every shared reference as its expanded group', () => {
    const steps = [...Array.from({ length: 7 }, () => ({ action: 'click' })), { action: 'sharedSteps', name: 'Shared Steps', id: 'one' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'two' }];
    const groups = { one: [{ action: 'type' }, { action: 'click' }], two: [{ action: 'click' }, { action: 'navigate' }] };
    expect(countCaseSteps(steps, groups)).toEqual({ authored: 9, expanded: 11, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps', name: 'Shared Steps', id: 'one' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'one' }], groups)).toEqual({ authored: 2, expanded: 4, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'click' }, { action: 'sharedSteps', name: 'Shared Steps', id: 'empty' }], { empty: [] })).toEqual({ authored: 2, expanded: 1, hasSharedReferences: true });
  });

  it('does not report an expanded count for unresolved or unsupported groups', () => {
    expect(countCaseSteps([{ action: 'sharedSteps', name: 'Shared Steps', id: 'missing' }], {})).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps' }], {})).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps', name: 'Shared Steps', id: 'nested' }], { nested: [{ action: 'sharedSteps', name: 'Shared Steps', id: 'other' }] })).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([{ action: 'sharedSteps', name: 'Shared Steps', id: 'bad' }], { bad: [null] })).toEqual({ authored: 1, hasSharedReferences: true });
    expect(countCaseSteps([null, { action: 'sharedSteps', name: 'Shared Steps', id: 'empty' }], { empty: [] })).toEqual({ authored: 2, hasSharedReferences: true });
  });
});
