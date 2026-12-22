import { Workbook } from 'exceljs';
import type { CellValue } from 'exceljs';
import { parse as parseCsv } from 'papaparse';

export const CANONICAL_HEADERS = [
  'Nombre',
  'Categoría',
  'Próxima fecha',
  'Se repite',
  'Monto',
  'Moneda',
  'Avisar antes',
  'Notas',
] as const;

const MANDATORY_HEADERS = [
  'Nombre',
  'Categoría',
  'Próxima fecha',
  'Se repite',
] as const;

export type RawCellValue = string | number | Date | null;

export interface RawRow {
  row: number;
  cells: Record<string, RawCellValue>;
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

const HEADER_LOOKUP = new Map<string, string>(
  CANONICAL_HEADERS.map((header) => [normalizeHeader(header), header]),
);

function assertMandatoryHeaders(found: Iterable<string>): void {
  const present = new Set(found);
  for (const required of MANDATORY_HEADERS) {
    if (!present.has(required)) {
      throw new ImportError(`Falta la columna obligatoria "${required}".`);
    }
  }
}

function isEmptyRow(cells: Record<string, RawCellValue>): boolean {
  return Object.values(cells).every(
    (value) => value === null || (typeof value === 'string' && value.trim() === ''),
  );
}

function extractExcelCellValue(value: CellValue): RawCellValue {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'boolean') {
    return String(value);
  }
  if (typeof value === 'object') {
    if ('formula' in value || 'sharedFormula' in value) {
      if (value.result === undefined) {
        return null;
      }
      return extractExcelCellValue(value.result);
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('');
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text;
    }
    if ('error' in value && typeof value.error === 'string') {
      return value.error;
    }
  }
  return null;
}

async function readXlsx(bytes: ArrayBuffer): Promise<RawRow[]> {
  if (bytes.byteLength === 0) {
    throw new ImportError('El archivo está vacío.');
  }

  const workbook = new Workbook();
  try {
    await workbook.xlsx.load(bytes);
  } catch {
    throw new ImportError('No se pudo leer el archivo Excel.');
  }

  const sheet = workbook.worksheets[0];
  if (sheet === undefined || sheet.rowCount === 0) {
    throw new ImportError('El archivo no tiene filas para importar.');
  }

  const columnMap = new Map<number, string>();
  const matchedHeaders = new Set<string>();
  const headerRow = sheet.getRow(1);

  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const raw = extractExcelCellValue(cell.value);
    if (raw === null) return;
    const trimmed = (raw instanceof Date ? String(raw) : String(raw))
      .replace(/^\uFEFF/, '')
      .trim();
    if (trimmed === '') return;
    const canonical = HEADER_LOOKUP.get(normalizeHeader(trimmed));
    if (canonical === undefined) {
      throw new ImportError(`Columna desconocida: "${trimmed}".`);
    }
    if (!matchedHeaders.has(canonical)) {
      columnMap.set(colNumber, canonical);
      matchedHeaders.add(canonical);
    }
  });

  if (columnMap.size === 0) {
    throw new ImportError('El archivo no contiene encabezados válidos.');
  }
  assertMandatoryHeaders(matchedHeaders);

  const rows: RawRow[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    const cells: Record<string, RawCellValue> = {};
    for (const [colNumber, header] of columnMap.entries()) {
      cells[header] = extractExcelCellValue(row.getCell(colNumber).value);
    }
    if (!isEmptyRow(cells)) {
      rows.push({ row: rowNumber, cells });
    }
  }

  if (rows.length === 0) {
    throw new ImportError('El archivo no tiene filas para importar.');
  }

  return rows;
}

function decodeCsvBytes(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(view);
  } catch {
    // Excel in Spanish locales saves CSV files as Windows-1252.
    return new TextDecoder('windows-1252').decode(view);
  }
}

function readCsv(bytes: ArrayBuffer): RawRow[] {
  if (bytes.byteLength === 0) {
    throw new ImportError('El archivo está vacío.');
  }

  const text = decodeCsvBytes(bytes).replace(/^\uFEFF/, '');
  const parsed = parseCsv<string[]>(text, {
    delimitersToGuess: [',', ';'],
    skipEmptyLines: false,
  });

  const fatalError = parsed.errors.find((err) => err.type === 'Quotes');
  if (fatalError !== undefined) {
    throw new ImportError('No se pudo leer el archivo CSV.');
  }

  if (parsed.data.length === 0) {
    throw new ImportError('El archivo no tiene filas para importar.');
  }

  const headerRow = parsed.data[0];
  const columnMap = new Map<number, string>();
  const matchedHeaders = new Set<string>();

  for (let colIndex = 0; colIndex < headerRow.length; colIndex++) {
    const raw = headerRow[colIndex];
    if (typeof raw !== 'string') continue;
    const trimmed = raw.replace(/^\uFEFF/, '').trim();
    if (trimmed === '') continue;
    const canonical = HEADER_LOOKUP.get(normalizeHeader(trimmed));
    if (canonical === undefined) {
      throw new ImportError(`Columna desconocida: "${trimmed}".`);
    }
    if (!matchedHeaders.has(canonical)) {
      columnMap.set(colIndex, canonical);
      matchedHeaders.add(canonical);
    }
  }

  if (columnMap.size === 0) {
    throw new ImportError('El archivo no contiene encabezados válidos.');
  }
  assertMandatoryHeaders(matchedHeaders);

  const rows: RawRow[] = [];
  for (let index = 1; index < parsed.data.length; index++) {
    const rawRow = parsed.data[index];
    const cells: Record<string, RawCellValue> = {};
    for (const [colIndex, header] of columnMap.entries()) {
      const rawValue = rawRow[colIndex];
      cells[header] =
        rawValue === undefined || rawValue === null || rawValue === ''
          ? null
          : rawValue;
    }
    if (!isEmptyRow(cells)) {
      rows.push({ row: index + 1, cells });
    }
  }

  if (rows.length === 0) {
    throw new ImportError('El archivo no tiene filas para importar.');
  }

  return rows;
}

export async function readFile(name: string, bytes: ArrayBuffer): Promise<RawRow[]> {
  const lower = name.trim().toLowerCase();
  if (lower.endsWith('.xlsx')) {
    return readXlsx(bytes);
  }
  if (lower.endsWith('.csv')) {
    return readCsv(bytes);
  }
  throw new ImportError('Formato no soportado. Usa un archivo .xlsx o .csv.');
}
