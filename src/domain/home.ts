import { daysBetween } from './dates';
import type { Item } from './types';

const WEEK_DAYS = 7;

export interface Groups {
  overdue: Item[];
  week: Item[];
  later: Item[];
  completed: Item[];
}

export function groupItems(items: Item[], today: string): Groups {
  const groups: Groups = { overdue: [], week: [], later: [], completed: [] };
  const sorted = [...items].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name, 'es'),
  );
  for (const item of sorted) {
    const remaining = daysBetween(today, item.dueDate);
    if (item.completed) groups.completed.push(item);
    else if (remaining < 0) groups.overdue.push(item);
    else if (remaining <= WEEK_DAYS) groups.week.push(item);
    else groups.later.push(item);
  }
  return groups;
}

export function totals(items: Item[], today: string, defaultCurrency: string) {
  const { overdue, week } = groupItems(items, today);
  const cents = new Map<string, number>();
  for (const item of [...overdue, ...week]) {
    if (item.amount === undefined) continue;
    const currency = item.currency || defaultCurrency;
    cents.set(currency, (cents.get(currency) ?? 0) + Math.round(item.amount * 100));
  }
  return {
    byCurrency: [...cents]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, value]) => ({ currency, total: value / 100 })),
    overdueCount: overdue.length,
    upcomingCount: week.length,
  };
}

export function hiddenOverdue(items: Item[], today: string, filter: string | null): number {
  if (filter === null) return 0;
  return groupItems(items, today).overdue.filter((item) => item.category !== filter).length;
}
