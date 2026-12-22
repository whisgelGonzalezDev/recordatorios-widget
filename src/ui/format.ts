import { daysBetween } from '../domain/dates';
import type { Item } from '../domain/types';

export function formatDisplayDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

export function formatMoney(amount: number, currency: string): string {
  const value = new Intl.NumberFormat('es', { maximumFractionDigits: 2 }).format(amount);
  return `${value} ${currency}`;
}

export function formatDueText(item: Item, today: string): string {
  const date = formatDisplayDate(item.dueDate);
  if (item.completed) return date;
  const remaining = daysBetween(today, item.dueDate);
  if (remaining === -1) return `Venció ayer · ${date}`;
  if (remaining < 0) return `Venció hace ${-remaining} días · ${date}`;
  if (remaining === 0) return `Vence hoy · ${date}`;
  if (remaining === 1) return `Vence mañana · ${date}`;
  return `En ${remaining} días · ${date}`;
}
