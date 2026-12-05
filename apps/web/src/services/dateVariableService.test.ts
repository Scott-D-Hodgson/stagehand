import { describe, expect, it } from 'vitest';
import { localDate, previewDateVariable } from './dateVariableService';

describe('Date variable preview', () => {
  it('uses local date fields and the matching locale format', () => {
    expect(localDate(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05');
    expect(previewDateVariable({ type: 'date', base: 'today', offsetDays: 29, format: 'MM/dd/yyyy', locales: { 'fr-CA': 'yyyy-MM-dd' } }, 'fr-CA', '2026-12-05')).toEqual({ resolved: true, value: '2027-01-03' });
  });
  it('rejects an invalid custom format', () => {
    expect(previewDateVariable({ type: 'date', base: '2026-01-01', format: 'bad' }, 'en-CA').resolved).toBe(false);
  });
});
