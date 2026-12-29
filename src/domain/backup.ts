import { DataError, parseData } from '../storage';
import type { AppData } from './types';

export const BACKUPS_KEPT = 10;

export function backupFileName(today: string): string {
  return `recordatorios-${today}.json`;
}

/** Only what the person would miss: housekeeping changes must not produce a new copy. */
export function backupContent(data: AppData): string {
  const {
    defaultCurrency, dailyTime, defaultLeadDays, theme, emailAlerts,
    dayPlanner, workStart, workEnd, workDays, idleMinutes,
  } = data.settings;
  return JSON.stringify({
    items: data.items,
    categories: data.categories,
    people: data.people,
    // The clock's own bookkeeping changes every few seconds and is not worth a copy.
    tasks: data.tasks.map(({ seenAt, awaySince, awayMs, warned, seen, ...task }) => task),
    settings: {
      defaultCurrency, dailyTime, defaultLeadDays, theme, emailAlerts,
      dayPlanner, workStart, workEnd, workDays, idleMinutes,
    },
  });
}

/**
 * An empty list from a fresh install must not replace real copies, but once this install owns the
 * folder it has to reach it, or deleted reminders would keep being mailed.
 */
export function shouldWriteCopy(itemCount: number, folderWrittenBefore: boolean): boolean {
  return itemCount > 0 || folderWrittenBefore;
}

export function readBackup(raw: string): AppData {
  const data = parseData(raw);
  const text = (value: unknown) => typeof value === 'string';
  const usable =
    data.items.every(
      (item) =>
        text(item?.id) &&
        text(item.name) &&
        text(item.category) &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate)) &&
        ['none', 'weekly', 'monthly', 'yearly'].includes(item.repeat) &&
        Number.isInteger(item.leadDays),
    ) &&
    data.categories.every((category) => text(category.name)) &&
    text(data.settings.defaultCurrency);
  if (!usable) {
    throw new DataError('El archivo está incompleto o dañado.');
  }
  return data;
}

export function restoreData(current: AppData, incoming: AppData): AppData {
  const { autostart, backupDir, lastBackupDate, emailAlerts } = current.settings;
  return {
    ...incoming,
    // A copy made before there were people must not erase the current ones.
    people: incoming.people.length > 0 ? incoming.people : current.people,
    // A clock that was running when the copy was made would count everything since as absence.
    tasks: incoming.tasks.length > 0
      ? incoming.tasks.map((t) => ({ ...t, startedAt: null, awaySince: null }))
      : current.tasks,
    dayPromptDate: current.dayPromptDate,
    summaryPromptDate: current.summaryPromptDate,
    settings: { ...incoming.settings, autostart, backupDir, lastBackupDate, emailAlerts },
    lastPaid: null,
    lastDailyDate: current.lastDailyDate,
    onboarding: current.onboarding,
  };
}
