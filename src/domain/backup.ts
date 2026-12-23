import { DataError, parseData } from '../storage';
import type { AppData } from './types';

export const BACKUPS_KEPT = 10;

export function backupFileName(today: string): string {
  return `recordatorios-${today}.json`;
}

/** Only what the person would miss: housekeeping changes must not produce a new copy. */
export function backupContent(data: AppData): string {
  const { defaultCurrency, dailyTime, defaultLeadDays, theme } = data.settings;
  return JSON.stringify({
    items: data.items,
    categories: data.categories,
    settings: { defaultCurrency, dailyTime, defaultLeadDays, theme },
  });
}

export function readBackup(raw: string): AppData {
  const data = parseData(raw);
  const usable = data.items.every(
    (item) =>
      typeof item?.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate)),
  );
  if (!usable) {
    throw new DataError('El archivo tiene recordatorios incompletos.');
  }
  return data;
}

export function restoreData(current: AppData, incoming: AppData): AppData {
  const { autostart, backupDir, lastBackupDate } = current.settings;
  return {
    ...incoming,
    settings: { ...incoming.settings, autostart, backupDir, lastBackupDate },
    lastPaid: null,
    lastDailyDate: current.lastDailyDate,
    onboarding: current.onboarding,
  };
}
