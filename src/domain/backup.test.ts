import { addTask, startTask, toggleDone } from './tasks';
import { describe, expect, it } from 'vitest';
import { DataError } from '../storage';
import { backupContent, backupFileName, readBackup, restoreData, shouldWriteCopy } from './backup';
import { addItems, emptyData } from './items';
import type { AppData } from './types';

const withItem = (name: string): AppData =>
  addItems(emptyData(), [
    { name, category: 'Pago', dueDate: '2027-01-10', repeat: 'none', leadDays: 3, notes: '' },
  ]);

describe('backup', () => {
  it('names the file by date', () => {
    expect(backupFileName('2026-12-22')).toBe('recordatorios-2026-12-22.json');
  });

  it('ignores housekeeping when deciding if something changed', () => {
    const data = withItem('Luz');
    const later = {
      ...data,
      lastDailyDate: '2026-12-22',
      settings: { ...data.settings, lastBackupDate: '2026-12-22', backupDir: 'D:/x' },
    };
    expect(backupContent(later)).toBe(backupContent(data));
    expect(backupContent(withItem('Agua'))).not.toBe(backupContent(data));
  });

  it('restores user data and keeps what belongs to this PC', () => {
    const current = withItem('Actual');
    current.settings = { ...current.settings, emailAlerts: true, autostart: false, backupDir: 'D:/aqui', lastBackupDate: '2026-12-20' };
    current.onboarding = { ...current.onboarding, seenRelease: '0.3.0' };
    current.lastDailyDate = '2026-12-22';
    const incoming = withItem('Copiado');
    incoming.settings = { ...incoming.settings, defaultCurrency: 'EUR', dailyTime: '18:00', backupDir: 'C:/otra' };
    incoming.lastPaid = incoming.items[0];

    const next = restoreData(current, incoming);

    expect(next.items.map((i) => i.name)).toEqual(['Copiado']);
    expect(next.settings).toEqual({
      ...incoming.settings,
      autostart: false,
      emailAlerts: true,
      backupDir: 'D:/aqui',
      lastBackupDate: '2026-12-20',
    });
    expect(next.onboarding).toEqual(current.onboarding);
    expect(next.lastDailyDate).toBe('2026-12-22');
    expect(next.lastPaid).toBeNull();
  });

  it('accepts a 0.1.0 copy and rejects unusable files', () => {
    const v1 = JSON.stringify({
      version: 1,
      items: [{ id: 'a', name: 'Luz', category: 'Pago', dueDate: '2027-01-10', repeat: 'none', leadDays: 3 }],
      categories: ['Pago'],
      settings: { defaultCurrency: 'USD', autostart: true },
    });
    expect(readBackup(v1).version).toBe(2);
    expect(() => readBackup('{"a":1}')).toThrow(DataError);
    expect(() => readBackup(JSON.stringify({ ...emptyData(), items: [{}] }))).toThrow(DataError);
  });
});

describe('damaged copies', () => {
  const broken = (change: object) => {
    const data = withItem('Luz');
    return JSON.stringify({ ...data, items: [{ ...data.items[0], ...change }] });
  };

  it('rejects anything that would break the screens later', () => {
    for (const change of [{ category: undefined }, { id: 1 }, { repeat: 'daily' }, { leadDays: 'x' }]) {
      expect(() => readBackup(broken(change))).toThrow(DataError);
    }
    const noName = { ...emptyData(), categories: [{ color: 'red', icon: 'tag' }] };
    expect(() => readBackup(JSON.stringify(noName))).toThrow(DataError);
  });
});

describe('email setting in copies', () => {
  it('produces a new copy when the switch changes', () => {
    const data = withItem('Luz');
    const on = { ...data, settings: { ...data.settings, emailAlerts: true } };
    expect(backupContent(on)).not.toBe(backupContent(data));
  });

  it('writes an empty list only over a folder this install already wrote', () => {
    expect(shouldWriteCopy(0, false)).toBe(false);
    expect(shouldWriteCopy(0, true)).toBe(true);
    expect(shouldWriteCopy(2, false)).toBe(true);
  });
});

describe('restoreData: tasks', () => {
  it('pauses a task that was running when the copy was made', () => {
    const base = addTask(emptyData(), 'Informe', 30, '2026-12-28');
    const copy = startTask(base, base.tasks[0].id, 1000);
    expect(restoreData(emptyData(), copy).tasks[0].startedAt).toBeNull();
    expect(restoreData(copy, emptyData()).tasks[0].startedAt).toBe(1000);
  });
});

describe('backupContent: tasks', () => {
  it('ignores the clock bookkeeping but notices real changes', () => {
    const base = addTask(emptyData(), 'Informe', 30, '2026-12-28');
    const ticked = { ...base, tasks: [{ ...base.tasks[0], seenAt: 5, awayMs: 9, warned: 1 }] };
    expect(backupContent(ticked)).toBe(backupContent(base));
    expect(backupContent(toggleDone(base, base.tasks[0].id, 0))).not.toBe(backupContent(base));
  });
});
