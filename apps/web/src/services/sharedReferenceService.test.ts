import { describe, expect, it } from 'vitest';
import { isMissingSharedReference } from './sharedReferenceService';

describe('shared-step reference availability', () => {
  it('identifies missing and malformed references without flagging unrelated steps', () => {
    const groups = { login: [] };
    expect(isMissingSharedReference({ action: 'sharedSteps', name: 'Shared Steps', id: 'login' }, groups)).toBe(false);
    expect(isMissingSharedReference({ action: 'sharedSteps', name: 'Shared Steps', id: 'missing' }, groups)).toBe(true);
    expect(isMissingSharedReference({ action: 'sharedSteps' }, groups)).toBe(true);
    expect(isMissingSharedReference({ action: 'navigate', name: 'Navigate', url: 'example.com' }, groups)).toBe(false);
  });
});
