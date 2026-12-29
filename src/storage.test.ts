import { describe, expect, it } from 'vitest';
import { emptyData } from './domain/items';
import { DataError, needsBackup, parseData } from './storage';

describe('parseData', () => {
  it('returns emptyData when raw is null', () => {
    expect(parseData(null)).toEqual(emptyData());
  });

  it('parses valid AppData with version 2', () => {
    const sample = {
      ...emptyData(),
      lastDailyDate: '2026-12-22',
    };

    expect(parseData(JSON.stringify(sample))).toEqual(sample);
  });

  it('throws DataError on truncated or malformed JSON', () => {
    expect(() => parseData('{"version":1,"items":[')).toThrow(DataError);
    expect(() => parseData('not-json')).toThrow(DataError);
  });

  it('throws DataError when the version is unknown or v2 is incomplete', () => {
    expect(() => parseData('{}')).toThrow(DataError);
    expect(() => parseData('{"version":3,"items":[]}')).toThrow(DataError);
    expect(() => parseData('null')).toThrow(DataError);
  });
});

const v1 = JSON.stringify({
  version: 1,
  items: [
    { id: 'a', name: 'Luz', category: 'Impuestos', dueDate: '2027-01-10' },
    { id: 'b', name: 'Agua', category: 'impuestos', dueDate: '2027-01-11' },
  ],
  categories: ['Pago', 'Suscripción', 'Otro'],
  settings: { defaultCurrency: 'EUR', autostart: false },
  lastPaid: null,
  lastDailyDate: '2026-12-20',
});

describe('version 1 migration', () => {
  it('keeps items and settings and converts categories once', () => {
    const data = parseData(v1);
    expect(data.version).toBe(2);
    expect(data.items.map((i) => [i.id, i.category])).toEqual([['a', 'Impuestos'], ['b', 'Impuestos']]);
    expect(data.categories.map((c) => c.name)).toEqual(['Pago', 'Suscripción', 'Otro', 'Impuestos']);
    expect(data.settings).toEqual({ ...emptyData().settings, defaultCurrency: 'EUR', autostart: false });
    expect(data.lastDailyDate).toBe('2026-12-20');
    expect(data.onboarding).toEqual({ seenRelease: '0.1.0', baseRelease: '0.1.0', doneSteps: [], checklistDismissed: false });
  });

  it('asks for a backup only for version 1', () => {
    expect(needsBackup(v1)).toBe(true);
    expect(needsBackup(null)).toBe(false);
    expect(needsBackup(JSON.stringify(emptyData()))).toBe(false);
  });

  it('rejects version 2 without onboarding', () => {
    const { onboarding: _omit, ...rest } = emptyData();
    expect(() => parseData(JSON.stringify(rest))).toThrow(DataError);
  });
});

describe('settings defaults', () => {
  const withSettings = (settings: object) =>
    parseData(JSON.stringify({ ...emptyData(), settings })).settings;

  it('fills the settings added in 0.3.0 without touching the rest', () => {
    expect(withSettings({ defaultCurrency: 'VES', autostart: false })).toEqual({
      ...emptyData().settings,
      defaultCurrency: 'VES',
      autostart: false,
    });
  });

  it('replaces invalid values with the defaults', () => {
    const settings = withSettings({ dailyTime: '25:99', defaultLeadDays: -2, theme: 'rosa', backupDir: 5 });
    expect(settings).toEqual(emptyData().settings);
    expect(withSettings({ emailAlerts: 'si' }).emailAlerts).toBe(false);
  });
});

describe('parseData: Mi día', () => {
  it('fills tasks and workday settings missing from older files', () => {
    const old = JSON.parse(JSON.stringify(emptyData()));
    delete old.tasks;
    delete old.settings.workStart;
    delete old.settings.dayPlanner;
    old.settings.idleMinutes = 0;
    const data = parseData(JSON.stringify(old));
    expect(data.tasks).toEqual([]);
    expect(data.settings).toMatchObject({ workStart: '08:00', dayPlanner: true, idleMinutes: 10 });
  });

  it('keeps tasks and drops broken ones', () => {
    const task = { id: 't', name: 'Informe', date: '2026-12-28', estimateMin: 30, spentMs: 0 };
    const data = parseData(JSON.stringify({ ...emptyData(), tasks: [task, { id: 'x' }] }));
    expect(data.tasks).toEqual([task]);
  });
});
