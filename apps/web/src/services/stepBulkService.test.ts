import { describe, expect, it } from 'vitest';
import { removeSelectedSteps } from './stepBulkService';

describe('bulk Step removal', () => {
  it('removes only selected Steps and preserves their original ordering', () => {
    const steps = [{ name: 'first' }, { name: 'second' }, { name: 'third' }, { name: 'fourth' }];
    expect(removeSelectedSteps(steps, [3, 0], JSON.stringify(steps))).toEqual([steps[1], steps[2]]);
    expect(steps).toHaveLength(4);
  });

  it('rejects changed Steps and invalid selections', () => {
    const steps = [{ name: 'first' }, { name: 'second' }];
    expect(removeSelectedSteps(steps, [0], '[]')).toBeUndefined();
    expect(removeSelectedSteps(steps, [], JSON.stringify(steps))).toBeUndefined();
    expect(removeSelectedSteps(steps, [0, 0], JSON.stringify(steps))).toBeUndefined();
    expect(removeSelectedSteps(steps, [2], JSON.stringify(steps))).toBeUndefined();
  });
});
