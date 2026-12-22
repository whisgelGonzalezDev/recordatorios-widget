import { Workbook } from 'exceljs';
import { EXAMPLE_ROW_NAME } from './parseRows';
import { CANONICAL_HEADERS } from './readFile';

const COLUMN_WIDTHS = [26, 16, 16, 14, 12, 10, 14, 30];

export async function buildTemplate(): Promise<Uint8Array> {
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet('Recordatorios');

  sheet.addRow([...CANONICAL_HEADERS]);
  sheet.addRow([
    EXAMPLE_ROW_NAME,
    'Suscripción',
    '15/01/2027',
    'Mensual',
    15,
    'USD',
    3,
    'Fila de ejemplo',
  ]);

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };

  COLUMN_WIDTHS.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });

  for (let rowNumber = 2; rowNumber <= 500; rowNumber++) {
    sheet.getCell(rowNumber, 4).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"No,Semanal,Mensual,Anual"'],
    };
  }

  const raw: unknown = await workbook.xlsx.writeBuffer();
  if (raw instanceof Uint8Array) {
    return new Uint8Array(raw);
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw);
  }
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength).slice();
  }
  throw new Error('No se pudo generar la plantilla de Excel.');
}
