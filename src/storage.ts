import { defaultCategories, ensureCategory } from './domain/categories';
import { emptyData } from './domain/items';
import type { AppData, Item, Person, Settings, Task } from './domain/types';

export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseData(raw: string | null): AppData {
  if (raw === null) {
    return emptyData();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new DataError('El archivo de datos está dañado o no es JSON válido.');
  }

  if (!isRecord(parsed)) {
    throw new DataError('El archivo de datos no tiene un formato válido.');
  }

  if (parsed.version !== 1 && parsed.version !== 2) {
    throw new DataError('La versión del archivo de datos no es compatible.');
  }

  if (!Array.isArray(parsed.items)) {
    throw new DataError('La lista de recordatorios del archivo de datos no es válida.');
  }

  if (!Array.isArray(parsed.categories)) {
    throw new DataError('La lista de categorías del archivo de datos no es válida.');
  }

  if (!isRecord(parsed.settings)) {
    throw new DataError('La configuración del archivo de datos no es válida.');
  }

  if (parsed.version === 1) {
    return migrateV1(parsed);
  }

  if (!isRecord(parsed.onboarding) || !parsed.categories.every(isRecord)) {
    throw new DataError('El archivo de datos está incompleto.');
  }

  const data = parsed as unknown as AppData;
  return {
    ...data,
    people: validPeople(parsed.people),
    tasks: validTasks(parsed.tasks),
    dayPromptDate: typeof parsed.dayPromptDate === 'string' ? parsed.dayPromptDate : null,
    summaryPromptDate: typeof parsed.summaryPromptDate === 'string' ? parsed.summaryPromptDate : null,
    settings: fillSettings(parsed.settings),
  };
}

function validPeople(raw: unknown): Person[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (p): p is Person =>
      isRecord(p) && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.email === 'string',
  );
}

function validTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (t): t is Task =>
      isRecord(t) && typeof t.id === 'string' && typeof t.name === 'string' &&
      typeof t.date === 'string' && typeof t.estimateMin === 'number' &&
      typeof t.spentMs === 'number',
  );
}

const isTime = (value: unknown) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value));

function fillSettings(raw: Record<string, unknown>): Settings {
  const defaults = emptyData().settings;
  const settings = { ...defaults, ...raw } as Settings;
  const lead = settings.defaultLeadDays;
  return {
    ...settings,
    dailyTime: isTime(settings.dailyTime) ? settings.dailyTime : defaults.dailyTime,
    dayPlanner: settings.dayPlanner !== false,
    workStart: isTime(settings.workStart) ? settings.workStart : defaults.workStart,
    workEnd: isTime(settings.workEnd) ? settings.workEnd : defaults.workEnd,
    workDays: Array.isArray(settings.workDays)
      ? settings.workDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      : defaults.workDays,
    idleMinutes:
      Number.isInteger(settings.idleMinutes) && settings.idleMinutes >= 2 && settings.idleMinutes <= 120
        ? settings.idleMinutes
        : defaults.idleMinutes,
    defaultLeadDays: Number.isInteger(lead) && lead >= 0 && lead <= 365 ? lead : defaults.defaultLeadDays,
    theme: ['system', 'light', 'dark'].includes(settings.theme) ? settings.theme : defaults.theme,
    backupDir: typeof settings.backupDir === 'string' ? settings.backupDir : null,
    emailAlerts: settings.emailAlerts === true,
  };
}

function migrateV1(old: Record<string, unknown>): AppData {
  let categories = defaultCategories();
  const resolve = (name: unknown): string => {
    const result = ensureCategory(categories, String(name ?? '').trim() || 'Otro');
    categories = result.categories;
    return result.name;
  };
  (old.categories as unknown[]).forEach(resolve);
  const retag = (item: Item): Item => ({ ...item, category: resolve(item.category) });
  const items = (old.items as Item[]).map(retag);
  const lastPaid = isRecord(old.lastPaid) ? retag(old.lastPaid as unknown as Item) : null;

  return {
    version: 2,
    items,
    categories,
    people: [],
    tasks: [],
    dayPromptDate: null,
    summaryPromptDate: null,
    settings: fillSettings(old.settings as Record<string, unknown>),
    lastPaid,
    lastDailyDate: (old.lastDailyDate as string | null | undefined) ?? null,
    onboarding: {
      seenRelease: '0.1.0',
      baseRelease: '0.1.0',
      doneSteps: [],
      checklistDismissed: false,
    },
  };
}

export function needsBackup(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    return (JSON.parse(raw) as { version?: unknown }).version === 1;
  } catch {
    return false;
  }
}
