import { emptyData } from './domain/items';
import type { AppData } from './domain/types';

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

  if (parsed.version !== 1) {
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

  return parsed as unknown as AppData;
}
