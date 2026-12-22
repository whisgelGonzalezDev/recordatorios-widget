import { describe, expect, it } from 'vitest';
import { groupItems, hiddenOverdue, totals } from './home';
import type { Item } from './types';

const item = (id: string, dueDate: string, extra: Partial<Item> = {}): Item => ({
  id, name: id, category: 'Pago', dueDate, anchorDay: 1, repeat: 'none', leadDays: 3,
  notes: '', completed: false, pendingAnnounce: false, ...extra,
});
const today = '2026-12-20';

describe('groupItems', () => {
  it('splits by urgency and sorts by date then name', () => {
    const groups = groupItems(
      [
        item('later', '2026-12-28'),
        item('b', '2026-12-27'),
        item('a', '2026-12-27'),
        item('now', '2026-12-20'),
        item('old', '2026-12-18'),
        item('done', '2026-12-01', { completed: true }),
      ],
      today,
    );
    expect(groups.overdue.map((i) => i.id)).toEqual(['old']);
    expect(groups.week.map((i) => i.id)).toEqual(['now', 'a', 'b']);
    expect(groups.later.map((i) => i.id)).toEqual(['later']);
    expect(groups.completed.map((i) => i.id)).toEqual(['done']);
  });
});

describe('totals', () => {
  it('sums overdue and the next 7 days per currency', () => {
    const result = totals(
      [
        item('a', '2026-12-18', { amount: 0.1 }),
        item('b', '2026-12-27', { amount: 0.2 }),
        item('c', '2026-12-21', { amount: 50, currency: 'VES' }),
        item('d', '2026-12-22'),
        item('e', '2026-12-28', { amount: 999 }),
        item('f', '2026-12-19', { amount: 999, completed: true }),
      ],
      today,
      'USD',
    );
    expect(result).toEqual({
      byCurrency: [
        { currency: 'USD', total: 0.3 },
        { currency: 'VES', total: 50 },
      ],
      overdueCount: 1,
      upcomingCount: 3,
    });
  });
});

describe('hiddenOverdue', () => {
  it('counts overdue items of other categories only when filtering', () => {
    const items = [
      item('a', '2026-12-18'),
      item('b', '2026-12-18', { category: 'Otro' }),
      item('c', '2026-12-25', { category: 'Otro' }),
    ];
    expect(hiddenOverdue(items, today, null)).toBe(0);
    expect(hiddenOverdue(items, today, 'Pago')).toBe(1);
  });
});
