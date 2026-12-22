import { Workbook } from 'exceljs';
import { describe, expect, it } from 'vitest';
import { ImportError, readFile } from './readFile';

const CANONICAL_HEADERS = [
  'Nombre',
  'Categoría',
  'Próxima fecha',
  'Se repite',
  'Monto',
  'Moneda',
  'Avisar antes',
  'Notas',
];

async function buildXlsx(rows: unknown[][]): Promise<ArrayBuffer> {
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet('Recordatorios');
  for (const row of rows) {
    sheet.addRow(row);
  }
  const raw: unknown = await workbook.xlsx.writeBuffer();
  if (raw instanceof ArrayBuffer) {
    return raw;
  }
  if (ArrayBuffer.isView(raw)) {
    const copy = new Uint8Array(raw.byteLength);
    copy.set(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
    return copy.buffer;
  }
  throw new Error('Unexpected buffer type from exceljs');
}

function utf8Bytes(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer;
}

function win1252Bytes(text: string): ArrayBuffer {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 0xff) {
      throw new Error(`Character U+${code.toString(16)} is outside Latin-1/Windows-1252 test helper range`);
    }
    bytes[i] = code;
  }
  return bytes.buffer;
}

describe('readFile', () => {
  it('reads xlsx with case- and accent-insensitive headers mapped to canonical keys and 1-based row numbers', async () => {
    const bytes = await buildXlsx([
      ['nombre', 'CATEGORIA', 'proxima fecha', 'Se Repite', 'MONTO', 'moneda', 'avisar antes', 'NOTAS'],
      ['Internet', 'Pago', '05/01/2027', 'Mensual', 45.5, 'USD', 3, 'Fibra'],
      ['Seguro', 'Otro', '15/02/2027', 'Anual', 300, 'EUR', 7, ''],
    ]);

    const rows = await readFile('pagos.xlsx', bytes);

    expect(rows).toHaveLength(2);
    expect(rows[0].row).toBe(2);
    expect(Object.keys(rows[0].cells).sort()).toEqual([...CANONICAL_HEADERS].sort());
    expect(rows[0].cells).toMatchObject({
      Nombre: 'Internet',
      Categoría: 'Pago',
      'Próxima fecha': '05/01/2027',
      'Se repite': 'Mensual',
      Monto: 45.5,
      Moneda: 'USD',
      'Avisar antes': 3,
      Notas: 'Fibra',
    });
    expect(rows[1].row).toBe(3);
    expect(rows[1].cells['Nombre']).toBe('Seguro');
  });

  it('preserves the UTC calendar day for Excel date cells and reads formula results', async () => {
    const bytes = await buildXlsx([
      CANONICAL_HEADERS,
      [
        'Alquiler',
        'Pago',
        new Date(Date.UTC(2027, 0, 5)),
        'Mensual',
        { formula: '100+25', result: 125 },
        'USD',
        3,
        null,
      ],
    ]);

    const rows = await readFile('fechas.xlsx', bytes);

    expect(rows).toHaveLength(1);
    const dateCell = rows[0].cells['Próxima fecha'];
    if (dateCell instanceof Date) {
      expect(dateCell.getUTCFullYear()).toBe(2027);
      expect(dateCell.getUTCMonth()).toBe(0);
      expect(dateCell.getUTCDate()).toBe(5);
    } else {
      expect(dateCell).toBe('2027-01-05');
    }
    expect(rows[0].cells['Monto']).toBe(125);
  });

  it('preserves 1-based file row numbers across blank rows in xlsx', async () => {
    const bytes = await buildXlsx([
      CANONICAL_HEADERS,
      ['Luz', 'Pago', '10/01/2027', 'Mensual'],
      [],
      ['Agua', 'Pago', '20/01/2027', 'Mensual'],
    ]);

    const rows = await readFile('huecos.xlsx', bytes);
    const agua = rows.find((entry) => entry.cells['Nombre'] === 'Agua');

    expect(agua).toBeDefined();
    expect(agua?.row).toBe(4);
  });

  it('allows files that only contain the mandatory columns', async () => {
    const bytes = await buildXlsx([
      ['Nombre', 'Categoría', 'Próxima fecha', 'Se repite'],
      ['Dominio', 'Suscripción', '01/03/2027', 'Anual'],
    ]);

    const rows = await readFile('minimo.xlsx', bytes);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      row: 2,
      cells: {
        Nombre: 'Dominio',
        Categoría: 'Suscripción',
        'Próxima fecha': '01/03/2027',
        'Se repite': 'Anual',
      },
    });
  });

  it('reads comma-separated UTF-8 CSV files', async () => {
    const csv = [
      'Nombre,Categoría,Próxima fecha,Se repite,Monto,Moneda,Avisar antes,Notas',
      'Streaming,Suscripción,05/01/2027,Mensual,12.99,USD,3,Plan familiar',
    ].join('\n');

    const rows = await readFile('lista.csv', utf8Bytes(csv));

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      row: 2,
      cells: {
        Nombre: 'Streaming',
        Categoría: 'Suscripción',
        'Próxima fecha': '05/01/2027',
        'Se repite': 'Mensual',
        Moneda: 'USD',
        Notas: 'Plan familiar',
      },
    });
  });

  it('reads semicolon-separated Windows-1252 CSV files preserving Spanish accents', async () => {
    const csv = [
      'Nombre;Categoría;Próxima fecha;Se repite;Monto;Moneda;Avisar antes;Notas',
      'Teléfono;Suscripción;15/01/2027;Mensual;"1.234,56";USD;3;Línea móvil',
    ].join('\r\n');

    const rows = await readFile('excel-es.csv', win1252Bytes(csv));

    expect(rows).toHaveLength(1);
    expect(rows[0].row).toBe(2);
    expect(rows[0].cells['Nombre']).toBe('Teléfono');
    expect(rows[0].cells['Categoría']).toBe('Suscripción');
    expect(rows[0].cells['Monto']).toBe('1.234,56');
    expect(rows[0].cells['Notas']).toBe('Línea móvil');
  });

  it('throws ImportError for unsupported extensions', async () => {
    await expect(readFile('pagos.txt', utf8Bytes('Nombre\nLuz'))).rejects.toBeInstanceOf(
      ImportError,
    );
    await expect(readFile('pagos.json', utf8Bytes('{}'))).rejects.toBeInstanceOf(ImportError);
    await expect(readFile('sin-extension', utf8Bytes(''))).rejects.toBeInstanceOf(ImportError);
  });

  it('throws ImportError for unreadable or empty files', async () => {
    await expect(
      readFile('danado.xlsx', utf8Bytes('no es un zip xlsx valido')),
    ).rejects.toBeInstanceOf(ImportError);
    await expect(readFile('vacio.xlsx', new ArrayBuffer(0))).rejects.toBeInstanceOf(ImportError);
    await expect(readFile('vacio.csv', new ArrayBuffer(0))).rejects.toBeInstanceOf(ImportError);
  });

  it('throws ImportError for header-only or rowless files', async () => {
    const emptySheet = await buildXlsx([]);
    const headerOnlyXlsx = await buildXlsx([CANONICAL_HEADERS]);
    const headerOnlyCsv = utf8Bytes('Nombre,Categoría,Próxima fecha,Se repite\n');

    await expect(readFile('sin-filas.xlsx', emptySheet)).rejects.toBeInstanceOf(ImportError);
    await expect(readFile('solo-encabezado.xlsx', headerOnlyXlsx)).rejects.toBeInstanceOf(
      ImportError,
    );
    await expect(readFile('solo-encabezado.csv', headerOnlyCsv)).rejects.toBeInstanceOf(ImportError);
  });

  it.each([
    { missing: 'Nombre', pattern: /nombre/i, headers: ['Categoría', 'Próxima fecha', 'Se repite'] },
    { missing: 'Categoría', pattern: /categor[ií]a/i, headers: ['Nombre', 'Próxima fecha', 'Se repite'] },
    { missing: 'Próxima fecha', pattern: /pr[oó]xima\s+fecha/i, headers: ['Nombre', 'Categoría', 'Se repite'] },
    { missing: 'Se repite', pattern: /se\s+repite/i, headers: ['Nombre', 'Categoría', 'Próxima fecha'] },
  ])('throws ImportError naming missing mandatory column $missing', async ({ pattern, headers }) => {
    const bytes = await buildXlsx([headers, ['A', 'B', 'C']]);

    await expect(readFile('incompleto.xlsx', bytes)).rejects.toThrow(ImportError);
    await expect(readFile('incompleto.xlsx', bytes)).rejects.toThrow(pattern);
  });

  it('throws ImportError naming any non-empty header outside canonical columns', async () => {
    const xlsxBytes = await buildXlsx([
      ['Nombre', 'Categoría', 'Próxima fecha', 'Se repite', 'Concepto'],
      ['Internet', 'Pago', '05/01/2027', 'Mensual', 'Extra'],
    ]);
    const csvBytes = utf8Bytes(
      [
        'Nombre,Categoría,Próxima fecha,Se repite,Etiqueta',
        'Internet,Pago,05/01/2027,Mensual,Hogar',
      ].join('\n'),
    );

    await expect(readFile('extra.xlsx', xlsxBytes)).rejects.toThrow(ImportError);
    await expect(readFile('extra.xlsx', xlsxBytes)).rejects.toThrow(/Concepto/);
    await expect(readFile('extra.csv', csvBytes)).rejects.toThrow(ImportError);
    await expect(readFile('extra.csv', csvBytes)).rejects.toThrow(/Etiqueta/);
  });

  it('ignores empty or whitespace-only headers alongside canonical columns', async () => {
    const xlsxBytes = await buildXlsx([
      ['Nombre', 'Categoría', 'Próxima fecha', 'Se repite', '   '],
      ['Internet', 'Pago', '05/01/2027', 'Mensual', ''],
    ]);
    const csvBytes = utf8Bytes(
      [
        'Nombre,Categoría,Próxima fecha,Se repite,',
        'Internet,Pago,05/01/2027,Mensual,',
      ].join('\n'),
    );

    const xlsxRows = await readFile('blanco.xlsx', xlsxBytes);
    const csvRows = await readFile('blanco.csv', csvBytes);

    expect(xlsxRows).toHaveLength(1);
    expect(xlsxRows[0].cells['Nombre']).toBe('Internet');
    expect(csvRows).toHaveLength(1);
    expect(csvRows[0].cells['Nombre']).toBe('Internet');
  });
});
