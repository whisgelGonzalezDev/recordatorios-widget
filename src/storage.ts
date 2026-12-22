import { defaultCategories, ensureCategory } from './domain/categories';
import { emptyData } from './domain/items';
import type { AppData, Item } from './domain/types';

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

  return parsed as unknown as AppData;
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
    settings: old.settings as AppData['settings'],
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
