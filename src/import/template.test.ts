import { Workbook } from 'exceljs';
import { describe, expect, it } from 'vitest';
import { emptyData } from '../domain/items';
import { parseRows } from './parseRows';
import { readFile } from './readFile';
import { buildTemplate } from './template';

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

describe('buildTemplate', () => {
  it('generates an xlsx with the canonical headers and example row', async () => {
    const bytes = await buildTemplate();
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(0);

    const workbook = new Workbook();
    await workbook.xlsx.load(toExactArrayBuffer(bytes));
    const sheet = workbook.worksheets[0];

    expect(sheet).toBeDefined();
    const headers = Array.from({ length: 8 }, (_, index) =>
      sheet.getRow(1).getCell(index + 1).value,
    );
    expect(headers).toEqual([
      'Nombre',
      'Categoría',
      'Próxima fecha',
      'Se repite',
      'Monto',
      'Moneda',
      'Avisar antes',
      'Notas',
    ]);
    expect(sheet.getRow(2).getCell(1).value).toBe('Ejemplo (borra esta fila)');
  });

  it('round-trips through readFile and parseRows with zero errors and zero valid drafts', async () => {
    const bytes = await buildTemplate();
    const rawRows = await readFile('plantilla.xlsx', toExactArrayBuffer(bytes));

    expect(rawRows).toHaveLength(1);
    expect(rawRows[0].row).toBe(2);
    expect(rawRows[0].cells['Nombre']).toBe('Ejemplo (borra esta fila)');

    const parsed = parseRows(rawRows, emptyData());
    expect(parsed).toEqual({
      valid: [],
      duplicates: [],
      errors: [],
    });
  });
});
