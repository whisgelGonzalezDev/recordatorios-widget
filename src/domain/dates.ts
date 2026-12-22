import type { Item, Repeat } from './types';

const MS_PER_DAY = 86_400_000;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

function parseISO(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function todayISO(now: Date): string {
  // Local getters prevent late-evening timestamps from shifting to the next UTC day.
  return formatDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function daysBetween(from: string, to: string): number {
  // UTC midnight keeps day counts exact across DST transitions.
  const start = parseISO(from);
  const end = parseISO(to);
  const startMs = Date.UTC(start.year, start.month - 1, start.day);
  const endMs = Date.UTC(end.year, end.month - 1, end.day);
  return (endMs - startMs) / MS_PER_DAY;
}

export function addPeriod(
  date: string,
  repeat: Exclude<Repeat, 'none'>,
  anchorDay: number,
): string {
  const { year, month, day } = parseISO(date);

  if (repeat === 'weekly') {
    const next = new Date(Date.UTC(year, month - 1, day + 7));
    return formatDate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  }

  if (repeat === 'monthly') {
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextDay = Math.min(anchorDay, daysInMonth(nextYear, nextMonth));
    return formatDate(nextYear, nextMonth, nextDay);
  }

  const nextYear = year + 1;
  const nextDay = Math.min(anchorDay, daysInMonth(nextYear, month));
  return formatDate(nextYear, month, nextDay);
}

export function status(
  item: Item,
  today: string,
): 'completed' | 'overdue' | 'today' | 'alert' | 'upcoming' {
  if (item.completed) return 'completed';
  const remaining = daysBetween(today, item.dueDate);
  if (remaining < 0) return 'overdue';
  if (remaining === 0) return 'today';
  if (remaining <= item.leadDays) return 'alert';
  return 'upcoming';
}
