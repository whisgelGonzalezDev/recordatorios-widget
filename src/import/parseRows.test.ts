import { describe, expect, it } from 'vitest';
import { addItems, emptyData } from '../domain/items';
import type { Draft } from '../domain/types';
import { parseRows } from './parseRows';
import type { RawRow } from './readFile';

function makeRow(
  row: number,
  overrides: Partial<Record<string, string | number | Date | null>> = {},
): RawRow {
  return {
    row,
    cells: {
      Nombre: 'Internet',
      Categoría: 'Pago',
      'Próxima fecha': '05/01/2027',
      'Se repite': 'Mensual',
      Monto: null,
      Moneda: null,
      'Avisar antes': null,
      Notas: null,
      ...overrides,
    },
  };
}

describe('parseRows', () => {
  it('parses a complete valid row and applies defaults for optional fields', () => {
    const data = {
      ...emptyData(),
      settings: { ...emptyData().settings, defaultCurrency: 'EUR' },
    };

    const result = parseRows(
      [
        makeRow(2, {
          Nombre: '  Internet fibra  ',
          Categoría: '  Pago  ',
          'Próxima fecha': '05/01/2027',
          'Se repite': 'Mensual',
          Monto: '45,50',
          Moneda: null,
          'Avisar antes': null,
          Notas: '  Débito automático  ',
        }),
        makeRow(3, {
          Nombre: 'Renovar DNI',
          Categoría: 'Otro',
          'Próxima fecha': '10/02/2027',
          'Se repite': 'No',
          Monto: '',
          Moneda: '',
          'Avisar antes': '',
          Notas: '',
        }),
        {
          row: 4,
          cells: {
            Nombre: 'Dominio',
            Categoría: 'Suscripción',
            'Próxima fecha': '01/03/2027',
            'Se repite': 'Anual',
          },
        },
      ],
      data,
    );

    expect(result.errors).toEqual([]);
    expect(result.duplicates).toEqual([]);
    expect(result.valid).toEqual<Draft[]>([
      {
        name: 'Internet fibra',
        category: 'Pago',
        dueDate: '2027-01-05',
        repeat: 'monthly',
        amount: 45.5,
        currency: 'EUR',
        leadDays: 3,
        notes: 'Débito automático',
      },
      {
        name: 'Renovar DNI',
        category: 'Otro',
        dueDate: '2027-02-10',
        repeat: 'none',
        amount: undefined,
        currency: undefined,
        leadDays: 3,
        notes: '',
      },
      {
        name: 'Dominio',
        category: 'Suscripción',
        dueDate: '2027-03-01',
        repeat: 'yearly',
        amount: undefined,
        currency: undefined,
        leadDays: 3,
        notes: '',
      },
    ]);
  });

  it('keeps explicit currency when provided alongside an amount', () => {
    const result = parseRows(
      [makeRow(2, { Monto: 100, Moneda: 'MXN' })],
      emptyData(),
    );

    expect(result.errors).toEqual([]);
    expect(result.valid[0].currency).toBe('MXN');
  });

  it('parses DD/MM/AAAA strings and UTC Date cells identically across timezones', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: 'Uno', 'Próxima fecha': '5/1/2027' }),
        makeRow(3, { Nombre: 'Dos', 'Próxima fecha': '05/01/2027' }),
        makeRow(4, { Nombre: 'Tres', 'Próxima fecha': '29/02/2028' }),
        makeRow(5, { Nombre: 'Cuatro', 'Próxima fecha': new Date(Date.UTC(2027, 0, 5, 0, 0, 0)) }),
        makeRow(6, { Nombre: 'Cinco', 'Próxima fecha': new Date(Date.UTC(2027, 0, 5, 23, 30, 0)) }),
      ],
      emptyData(),
    );

    expect(result.errors).toEqual([]);
    expect(result.valid.map((item) => item.dueDate)).toEqual([
      '2027-01-05',
      '2027-01-05',
      '2028-02-29',
      '2027-01-05',
      '2027-01-05',
    ]);
  });

  it('reports errors with row number and Spanish reason for invalid or missing dates', () => {
    const result = parseRows(
      [
        makeRow(2, { 'Próxima fecha': '31/02/2027' }),
        makeRow(3, { 'Próxima fecha': '29/02/2027' }),
        makeRow(4, { 'Próxima fecha': '2027-13-01' }),
        makeRow(5, { 'Próxima fecha': 'mañana' }),
        makeRow(6, { 'Próxima fecha': null }),
      ],
      emptyData(),
    );

    expect(result.valid).toEqual([]);
    expect(result.errors).toHaveLength(5);
    expect(result.errors.map((err) => err.row)).toEqual([2, 3, 4, 5, 6]);
    for (const err of result.errors) {
      expect(err.reason.trim().length).toBeGreaterThan(0);
    }
  });

  it('parses repeat values case-insensitively and rejects unknown values', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: 'A', 'Se repite': 'no' }),
        makeRow(3, { Nombre: 'B', 'Se repite': 'SEMANAL' }),
        makeRow(4, { Nombre: 'C', 'Se repite': 'Mensual' }),
        makeRow(5, { Nombre: 'D', 'Se repite': 'anual' }),
        makeRow(6, { Nombre: 'E', 'Se repite': 'Diario' }),
        makeRow(7, { Nombre: 'F', 'Se repite': '' }),
      ],
      emptyData(),
    );

    expect(result.valid.map((item) => item.repeat)).toEqual([
      'none',
      'weekly',
      'monthly',
      'yearly',
    ]);
    expect(result.errors.map((err) => err.row)).toEqual([6, 7]);
    for (const err of result.errors) {
      expect(err.reason.trim().length).toBeGreaterThan(0);
    }
  });

  it('parses formatted amounts and rejects non-numeric or negative values', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: 'A', Monto: '1.234,56' }),
        makeRow(3, { Nombre: 'B', Monto: '1,234.56' }),
        makeRow(4, { Nombre: 'C', Monto: '10,5' }),
        makeRow(5, { Nombre: 'D', Monto: '$ 10' }),
        makeRow(6, { Nombre: 'E', Monto: 250.75 }),
        makeRow(7, { Nombre: 'F', Monto: 'abc' }),
        makeRow(8, { Nombre: 'G', Monto: '-10' }),
        makeRow(9, { Nombre: 'H', Monto: -5 }),
      ],
      emptyData(),
    );

    expect(result.valid.map((item) => item.amount)).toEqual([1234.56, 1234.56, 10.5, 10, 250.75]);
    expect(result.errors.map((err) => err.row)).toEqual([7, 8, 9]);
  });

  it('validates leadDays as an integer >= 0 and defaults empty to 3', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: 'A', 'Avisar antes': 0 }),
        makeRow(3, { Nombre: 'B', 'Avisar antes': '7' }),
        makeRow(4, { Nombre: 'C', 'Avisar antes': null }),
        makeRow(5, { Nombre: 'D', 'Avisar antes': -1 }),
        makeRow(6, { Nombre: 'E', 'Avisar antes': '1.5' }),
        makeRow(7, { Nombre: 'F', 'Avisar antes': 'tres' }),
      ],
      emptyData(),
    );

    expect(result.valid.map((item) => item.leadDays)).toEqual([0, 7, 3]);
    expect(result.errors.map((err) => err.row)).toEqual([5, 6, 7]);
  });

  it('reports errors when mandatory name or category is empty', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: '   ' }),
        makeRow(3, { Categoría: null }),
      ],
      emptyData(),
    );

    expect(result.valid).toEqual([]);
    expect(result.errors.map((err) => err.row)).toEqual([2, 3]);
    for (const err of result.errors) {
      expect(err.reason.trim().length).toBeGreaterThan(0);
    }
  });

  it('ignores empty rows and the template example row', () => {
    const result = parseRows(
      [
        {
          row: 2,
          cells: {
            Nombre: 'Ejemplo (borra esta fila)',
            Categoría: 'Suscripción',
            'Próxima fecha': '15/01/2027',
            'Se repite': 'Mensual',
            Monto: 15,
            Moneda: 'USD',
            'Avisar antes': 3,
            Notas: 'Fila de ejemplo',
          },
        },
        {
          row: 3,
          cells: {
            Nombre: null,
            Categoría: '',
            'Próxima fecha': null,
            'Se repite': '  ',
            Monto: null,
            Moneda: null,
            'Avisar antes': null,
            Notas: null,
          },
        },
        makeRow(4, { Nombre: 'Gimnasio' }),
      ],
      emptyData(),
    );

    expect(result.errors).toEqual([]);
    expect(result.duplicates).toEqual([]);
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0].name).toBe('Gimnasio');
  });

  it('detects duplicates against existing data and within the same file case-insensitively', () => {
    const data = addItems(emptyData(), [
      {
        name: 'Netflix',
        category: 'Suscripción',
        dueDate: '2027-01-15',
        repeat: 'monthly',
        leadDays: 3,
        notes: '',
      },
    ]);

    const result = parseRows(
      [
        makeRow(2, {
          Nombre: '  netflix  ',
          Categoría: 'SUSCRIPCIÓN',
          'Próxima fecha': '15/01/2027',
          'Se repite': 'Mensual',
        }),
        makeRow(3, {
          Nombre: 'Netflix',
          Categoría: 'Suscripción',
          'Próxima fecha': '15/02/2027',
          'Se repite': 'Mensual',
        }),
        makeRow(4, {
          Nombre: 'Spotify',
          Categoría: 'Suscripción',
          'Próxima fecha': '20/01/2027',
          'Se repite': 'Mensual',
        }),
        makeRow(5, {
          Nombre: 'SPOTIFY',
          Categoría: 'suscripción',
          'Próxima fecha': '20/01/2027',
          'Se repite': 'Mensual',
        }),
      ],
      data,
    );

    expect(result.errors).toEqual([]);
    expect(result.valid.map((item) => [item.name, item.dueDate])).toEqual([
      ['Netflix', '2027-02-15'],
      ['Spotify', '2027-01-20'],
    ]);
    expect(result.duplicates).toHaveLength(2);
    expect(result.duplicates[0].row).toBe(2);
    expect(result.duplicates[0].draft.dueDate).toBe('2027-01-15');
    expect(result.duplicates[1].row).toBe(5);
    expect(result.duplicates[1].draft.dueDate).toBe('2027-01-20');
  });

  it('rejects ambiguous amounts and euro or pound symbols as row errors', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: 'A', Monto: '1.500' }),
        makeRow(3, { Nombre: 'B', Monto: '1,500' }),
        makeRow(4, { Nombre: 'C', Monto: '$ 1.500' }),
        makeRow(5, { Nombre: 'D', Monto: '€ 10' }),
        makeRow(6, { Nombre: 'E', Monto: '£ 25.50' }),
      ],
      emptyData(),
    );

    expect(result.valid).toEqual([]);
    expect(result.errors.map((err) => err.row)).toEqual([2, 3, 4, 5, 6]);
    for (const err of result.errors) {
      expect(err.reason.trim().length).toBeGreaterThan(0);
    }
  });

  it('formats a Date in Notas as DD/MM/AAAA text using the UTC calendar day', () => {
    const result = parseRows(
      [
        makeRow(2, {
          Nombre: 'Inicio',
          Notas: new Date(Date.UTC(2027, 0, 5, 0, 0, 0)),
        }),
        makeRow(3, {
          Nombre: 'Cierre',
          Notas: new Date(Date.UTC(2027, 11, 31, 23, 30, 0)),
        }),
      ],
      emptyData(),
    );

    expect(result.errors).toEqual([]);
    expect(result.valid.map((item) => item.notes)).toEqual([
      '05/01/2027',
      '31/12/2027',
    ]);
  });

  it('keeps Moneda as currency even when Monto is empty', () => {
    const result = parseRows(
      [
        makeRow(2, { Nombre: 'Sin monto con moneda', Monto: null, Moneda: '  mxn  ' }),
        makeRow(3, { Nombre: 'Sin monto vacio', Monto: '', Moneda: 'EUR' }),
      ],
      emptyData(),
    );

    expect(result.errors).toEqual([]);
    expect(result.valid[0].amount).toBeUndefined();
    expect(result.valid[0].currency).toBe('MXN');
    expect(result.valid[1].amount).toBeUndefined();
    expect(result.valid[1].currency).toBe('EUR');
  });
});

describe('default lead days', () => {
  it('uses the configured value when the row has none', () => {
    const data = emptyData();
    data.settings.defaultLeadDays = 10;
    const result = parseRows(
      [{ row: 2, cells: { Nombre: 'Luz', Categoría: 'Pago', 'Próxima fecha': '10/01/2027', 'Se repite': 'No' } }],
      data,
    );
    expect(result.valid[0].leadDays).toBe(10);
  });
});
