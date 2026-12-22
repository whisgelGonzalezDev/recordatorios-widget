import { describe, expect, it } from 'vitest';
import { addPeriod, daysBetween, status, todayISO } from './dates';
import type { Item } from './types';

const baseItem: Item = {
  id: 'item-1',
  name: 'Internet',
  category: 'Pago',
  dueDate: '2026-12-25',
  anchorDay: 25,
  repeat: 'monthly',
  leadDays: 3,
  notes: '',
  completed: false,
  pendingAnnounce: false,
};

function makeItem(overrides: Partial<Item> = {}): Item {
  return { ...baseItem, ...overrides };
}

describe('todayISO', () => {
  it('returns the local calendar day at 23:30 local time', () => {
    expect(todayISO(new Date(2026, 11, 22, 23, 30, 0))).toBe('2026-12-22');
  });

  it('zero-pads single-digit months and days at 00:15 local time', () => {
    expect(todayISO(new Date(2026, 0, 5, 0, 15, 0))).toBe('2026-01-05');
  });
});

describe('daysBetween', () => {
  it('returns 0 for the same day', () => {
    expect(daysBetween('2026-12-22', '2026-12-22')).toBe(0);
  });

  it('returns positive days across month and year boundaries', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('returns negative days when target is before source', () => {
    expect(daysBetween('2026-12-25', '2026-12-22')).toBe(-3);
  });

  it('counts leap days and DST transition boundaries without off-by-one', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
  });
});

describe('addPeriod', () => {
  it('clamps monthly 31st to Feb 28 and restores anchorDay 31 in March', () => {
    const feb = addPeriod('2027-01-31', 'monthly', 31);
    expect(feb).toBe('2027-02-28');
    expect(addPeriod(feb, 'monthly', 31)).toBe('2027-03-31');
  });

  it('clamps monthly 31st to Feb 29 in leap years and restores 31 in March', () => {
    const febLeap = addPeriod('2028-01-31', 'monthly', 31);
    expect(febLeap).toBe('2028-02-29');
    expect(addPeriod(febLeap, 'monthly', 31)).toBe('2028-03-31');
  });

  it('rolls over monthly dates from December to January', () => {
    expect(addPeriod('2026-12-15', 'monthly', 15)).toBe('2027-01-15');
  });

  it('clamps yearly Feb 29 to Feb 28 and restores Feb 29 on leap years', () => {
    expect(addPeriod('2028-02-29', 'yearly', 29)).toBe('2029-02-28');
    expect(addPeriod('2031-02-28', 'yearly', 29)).toBe('2032-02-29');
  });

  it('adds 7 days for weekly repeat and crosses year boundary', () => {
    expect(addPeriod('2026-12-28', 'weekly', 28)).toBe('2027-01-04');
    expect(addPeriod('2027-01-04', 'weekly', 28)).toBe('2027-01-11');
  });
});

describe('status', () => {
  it('returns completed when completed is true even if past due', () => {
    expect(status(makeItem({ dueDate: '2026-12-01', completed: true }), '2026-12-22')).toBe(
      'completed',
    );
  });

  it('returns overdue when dueDate is before today', () => {
    expect(status(makeItem({ dueDate: '2026-12-21' }), '2026-12-22')).toBe('overdue');
  });

  it('returns today when dueDate equals today', () => {
    expect(status(makeItem({ dueDate: '2026-12-22' }), '2026-12-22')).toBe('today');
  });

  it('returns alert when remaining days are at or below leadDays', () => {
    expect(status(makeItem({ dueDate: '2026-12-25', leadDays: 3 }), '2026-12-22')).toBe('alert');
    expect(status(makeItem({ dueDate: '2026-12-23', leadDays: 3 }), '2026-12-22')).toBe('alert');
  });

  it('returns upcoming when remaining days exceed leadDays', () => {
    expect(status(makeItem({ dueDate: '2026-12-26', leadDays: 3 }), '2026-12-22')).toBe('upcoming');
    expect(status(makeItem({ dueDate: '2026-12-23', leadDays: 0 }), '2026-12-22')).toBe('upcoming');
  });
});
