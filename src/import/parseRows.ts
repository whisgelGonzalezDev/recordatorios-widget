import type { AppData, Draft, Repeat } from '../domain/types';
import type { RawCellValue, RawRow } from './readFile';

export const EXAMPLE_ROW_NAME = 'Ejemplo (borra esta fila)';

export interface DuplicateEntry {
  row: number;
  draft: Draft;
}

export interface RowError {
  row: number;
  reason: string;
}

export interface ParseRowsResult {
  valid: Draft[];
  duplicates: DuplicateEntry[];
  errors: RowError[];
}

const REPEAT_MAP: Record<string, Repeat> = {
  no: 'none',
  semanal: 'weekly',
  mensual: 'monthly',
  anual: 'yearly',
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatISODate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

function asTrimmedString(value: RawCellValue | undefined): string {
  if (value === null || value === undefined || value instanceof Date) {
    return '';
  }
  return String(value).trim();
}

function isEmptyRow(cells: Record<string, RawCellValue>): boolean {
  return Object.values(cells).every(
    (value) => value === null || value === undefined || (typeof value === 'string' && value.trim() === ''),
  );
}

function parseDueDate(value: RawCellValue | undefined): { value?: string; error?: string } {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return { error: 'La fecha no es válida.' };
    }
    // Excel serial dates are decoded by exceljs at UTC midnight regardless of local timezone.
    return {
      value: formatISODate(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate()),
    };
  }

  if (value === null || value === undefined) {
    return { error: 'Falta la próxima fecha.' };
  }

  if (typeof value !== 'string') {
    return { error: 'La fecha debe tener el formato DD/MM/AAAA.' };
  }

  const trimmed = value.trim();
  if (trimmed === '') {
    return { error: 'Falta la próxima fecha.' };
  }

  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (match === null) {
    return { error: 'La fecha debe tener el formato DD/MM/AAAA.' };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return { error: 'La fecha no existe en el calendario.' };
  }

  return { value: formatISODate(year, month, day) };
}

function parseRepeat(value: RawCellValue | undefined): { value?: Repeat; error?: string } {
  const trimmed = asTrimmedString(value).toLowerCase();
  if (trimmed === '') {
    return { error: 'Falta indicar si se repite (No, Semanal, Mensual o Anual).' };
  }
  const mapped = REPEAT_MAP[trimmed];
  if (mapped === undefined) {
    return { error: 'Valor de "Se repite" no válido. Usa No, Semanal, Mensual o Anual.' };
  }
  return { value: mapped };
}

function parseAmount(
  value: RawCellValue | undefined,
): { value: number | undefined; error?: string } {
  if (value === null || value === undefined) {
    return { value: undefined };
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { value: undefined, error: 'El monto no es un número válido.' };
    }
    if (value < 0) {
      return { value: undefined, error: 'El monto no puede ser negativo.' };
    }
    return { value };
  }

  if (typeof value !== 'string') {
    return { value: undefined, error: 'El monto no es un número válido.' };
  }

  const cleaned = value.replace(/[\s\u00a0$€£]/g, '');
  if (cleaned === '') {
    return { value: undefined };
  }
  if (cleaned.startsWith('-')) {
    return { value: undefined, error: 'El monto no puede ser negativo.' };
  }

  let normalized = cleaned;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.');
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { value: undefined, error: 'El monto no es un número válido.' };
  }

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { value: undefined, error: 'El monto no es un número válido.' };
  }

  return { value: numeric };
}

function parseLeadDays(value: RawCellValue | undefined): { value?: number; error?: string } {
  if (value === null || value === undefined) {
    return { value: 3 };
  }

  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 0) {
      return {
        error: 'Los días de anticipación deben ser un número entero mayor o igual a 0.',
      };
    }
    return { value };
  }

  if (typeof value !== 'string') {
    return {
      error: 'Los días de anticipación deben ser un número entero mayor o igual a 0.',
    };
  }

  const trimmed = value.trim();
  if (trimmed === '') {
    return { value: 3 };
  }

  if (!/^\d+$/.test(trimmed)) {
    return {
      error: 'Los días de anticipación deben ser un número entero mayor o igual a 0.',
    };
  }

  const numeric = Number(trimmed);
  if (!Number.isSafeInteger(numeric) || numeric < 0) {
    return {
      error: 'Los días de anticipación deben ser un número entero mayor o igual a 0.',
    };
  }

  return { value: numeric };
}

function duplicateKey(name: string, category: string, dueDate: string): string {
  return `${name.trim().toLowerCase()}\0${category.trim().toLowerCase()}\0${dueDate}`;
}

export function parseRows(rows: RawRow[], data: AppData): ParseRowsResult {
  const seen = new Set<string>(
    data.items.map((item) => duplicateKey(item.name, item.category, item.dueDate)),
  );

  const valid: Draft[] = [];
  const duplicates: DuplicateEntry[] = [];
  const errors: RowError[] = [];

  for (const entry of rows) {
    if (isEmptyRow(entry.cells)) {
      continue;
    }

    const name = asTrimmedString(entry.cells['Nombre']);
    if (name.toLowerCase() === EXAMPLE_ROW_NAME.toLowerCase()) {
      continue;
    }

    const reasons: string[] = [];

    if (name === '') {
      reasons.push('Falta el nombre.');
    }

    const category = asTrimmedString(entry.cells['Categoría']);
    if (category === '') {
      reasons.push('Falta la categoría.');
    }

    const dueDate = parseDueDate(entry.cells['Próxima fecha']);
    if (dueDate.error !== undefined) {
      reasons.push(dueDate.error);
    }

    const repeat = parseRepeat(entry.cells['Se repite']);
    if (repeat.error !== undefined) {
      reasons.push(repeat.error);
    }

    const amount = parseAmount(entry.cells['Monto']);
    if (amount.error !== undefined) {
      reasons.push(amount.error);
    }

    const leadDays = parseLeadDays(entry.cells['Avisar antes']);
    if (leadDays.error !== undefined) {
      reasons.push(leadDays.error);
    }

    if (reasons.length > 0) {
      errors.push({ row: entry.row, reason: reasons.join(' ') });
      continue;
    }

    const rawCurrency = asTrimmedString(entry.cells['Moneda']).toUpperCase();
    const currency =
      amount.value === undefined
        ? undefined
        : rawCurrency !== ''
          ? rawCurrency
          : data.settings.defaultCurrency;

    const draft: Draft = {
      name,
      category,
      dueDate: dueDate.value!,
      repeat: repeat.value!,
      amount: amount.value,
      currency,
      leadDays: leadDays.value!,
      notes: asTrimmedString(entry.cells['Notas']),
    };

    const key = duplicateKey(draft.name, draft.category, draft.dueDate);
    if (seen.has(key)) {
      duplicates.push({ row: entry.row, draft });
    } else {
      seen.add(key);
      valid.push(draft);
    }
  }

  return { valid, duplicates, errors };
}
