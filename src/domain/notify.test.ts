import { describe, expect, it } from 'vitest';
import { emptyData } from './items';
import { hasUrgent, planNotification } from './notify';
import type { AppData, Item } from './types';

const baseItem: Item = {
  id: 'item-1',
  name: 'Internet',
  category: 'Pago',
  dueDate: '2026-12-22',
  anchorDay: 22,
  repeat: 'monthly',
  leadDays: 3,
  notes: '',
  completed: false,
  pendingAnnounce: false,
};

function makeItem(overrides: Partial<Item> = {}): Item {
  return { ...baseItem, ...overrides };
}

function makeData(items: Item[], lastDailyDate: string | null = null): AppData {
  return {
    ...emptyData(),
    items,
    lastDailyDate,
  };
}

describe('planNotification', () => {
  it('returns no message and the exact same data object before 9:00 without pendingAnnounce items', () => {
    const data = makeData([
      makeItem({ id: '1', dueDate: '2026-12-22', pendingAnnounce: false }),
    ]);

    const result = planNotification(data, new Date(2026, 11, 22, 8, 59, 0));

    expect(result.message).toBeNull();
    expect(result.data).toBe(data);
  });

  it('emits one daily summary from 9:00 when lastDailyDate differs from today and stays silent on a second call', () => {
    const data = makeData(
      [makeItem({ id: '1', name: 'Internet', dueDate: '2026-12-24', leadDays: 3 })],
      null,
    );

    const first = planNotification(data, new Date(2026, 11, 22, 9, 0, 0));
    expect(first.message).toEqual({
      title: 'Recordatorios: 1 por atender',
      body: 'Internet: vence en 2 días',
    });
    expect(first.data.lastDailyDate).toBe('2026-12-22');

    const second = planNotification(first.data, new Date(2026, 11, 22, 10, 30, 0));
    expect(second.message).toBeNull();
    expect(second.data).toBe(first.data);
  });

  it('announces only pendingAnnounce items in alert before 9:00 without updating lastDailyDate', () => {
    const data = makeData(
      [
        makeItem({ id: '1', name: 'Luz', dueDate: '2026-12-22', pendingAnnounce: false }),
        makeItem({ id: '2', name: 'Agua', dueDate: '2026-12-23', leadDays: 3, pendingAnnounce: true }),
      ],
      '2026-12-21',
    );

    const result = planNotification(data, new Date(2026, 11, 22, 8, 30, 0));

    expect(result.message).toEqual({
      title: 'Recordatorios: 1 por atender',
      body: 'Agua: vence en 1 día',
    });
    expect(result.data.lastDailyDate).toBe('2026-12-21');
    expect(result.data.items.every((item) => !item.pendingAnnounce)).toBe(true);
  });

  it('announces only pendingAnnounce items in alert after the daily summary was already sent today', () => {
    const data = makeData(
      [
        makeItem({ id: '1', name: 'Internet', dueDate: '2026-12-22', pendingAnnounce: false }),
        makeItem({ id: '2', name: 'Luz', dueDate: '2026-12-20', pendingAnnounce: true }),
      ],
      '2026-12-22',
    );

    const result = planNotification(data, new Date(2026, 11, 22, 14, 0, 0));

    expect(result.message).toEqual({
      title: 'Recordatorios: 1 por atender',
      body: 'Luz: venció hace 2 días',
    });
    expect(result.data.lastDailyDate).toBe('2026-12-22');
    expect(result.data.items.every((item) => !item.pendingAnnounce)).toBe(true);
  });

  it('clears pendingAnnounce on all items after any call, even when not in alert', () => {
    const data = makeData([
      makeItem({ id: '1', dueDate: '2026-12-30', leadDays: 3, pendingAnnounce: true }),
      makeItem({ id: '2', dueDate: '2026-12-22', completed: true, pendingAnnounce: true }),
    ]);

    const result = planNotification(data, new Date(2026, 11, 22, 8, 0, 0));

    expect(result.message).toBeNull();
    expect(result.data).not.toBe(data);
    expect(result.data.items.every((item) => !item.pendingAnnounce)).toBe(true);
    expect(data.items.every((item) => item.pendingAnnounce)).toBe(true);
  });

  it('emits only one summary after several days without checking', () => {
    const data = makeData(
      [
        makeItem({ id: '1', name: 'Renta', dueDate: '2026-12-20' }),
        makeItem({ id: '2', name: 'Gas', dueDate: '2026-12-22' }),
      ],
      '2026-12-18',
    );

    const first = planNotification(data, new Date(2026, 11, 22, 11, 0, 0));
    expect(first.message).toEqual({
      title: 'Recordatorios: 2 por atender',
      body: ['Renta: venció hace 2 días', 'Gas: vence hoy'].join('\n'),
    });
    expect(first.data.lastDailyDate).toBe('2026-12-22');

    const second = planNotification(first.data, new Date(2026, 11, 22, 11, 5, 0));
    expect(second.message).toBeNull();
    expect(second.data).toBe(first.data);
  });

  it('excludes completed items from notifications', () => {
    const withActive = makeData(
      [
        makeItem({ id: '1', name: 'Pagado', dueDate: '2026-12-20', completed: true, pendingAnnounce: true }),
        makeItem({ id: '2', name: 'Seguro', dueDate: '2026-12-22', completed: false }),
      ],
      null,
    );

    const activeResult = planNotification(withActive, new Date(2026, 11, 22, 9, 30, 0));
    expect(activeResult.message).toEqual({
      title: 'Recordatorios: 1 por atender',
      body: 'Seguro: vence hoy',
    });

    const onlyCompleted = makeData(
      [makeItem({ id: '1', dueDate: '2026-12-20', completed: true })],
      null,
    );
    const completedResult = planNotification(onlyCompleted, new Date(2026, 11, 22, 9, 30, 0));
    expect(completedResult.message).toBeNull();
  });

  it('formats up to 4 sorted lines and appends y N más when there are more than 4 items', () => {
    const sixAlertItems = makeData([
      makeItem({ id: '6', name: 'Netflix', dueDate: '2026-12-25', leadDays: 3 }),
      makeItem({ id: '2', name: 'Agua', dueDate: '2026-12-21' }),
      makeItem({ id: '3', name: 'Luz', dueDate: '2026-12-22' }),
      makeItem({ id: '1', name: 'Gas', dueDate: '2026-12-20' }),
      makeItem({ id: '4', name: 'Tel', dueDate: '2026-12-23', leadDays: 3 }),
      makeItem({ id: '5', name: 'Gym', dueDate: '2026-12-24', leadDays: 3 }),
      makeItem({ id: '7', name: 'Futuro', dueDate: '2026-12-26', leadDays: 3 }),
    ]);

    const overFour = planNotification(sixAlertItems, new Date(2026, 11, 22, 9, 0, 0));
    expect(overFour.message).toEqual({
      title: 'Recordatorios: 6 por atender',
      body: [
        'Gas: venció hace 2 días',
        'Agua: venció hace 1 día',
        'Luz: vence hoy',
        'Tel: vence en 1 día',
        'y 2 más',
      ].join('\n'),
    });

    const exactFourItems = makeData(sixAlertItems.items.slice(0, 4));
    const exactFour = planNotification(exactFourItems, new Date(2026, 11, 22, 9, 0, 0));
    expect(exactFour.message).toEqual({
      title: 'Recordatorios: 4 por atender',
      body: [
        'Gas: venció hace 2 días',
        'Agua: venció hace 1 día',
        'Luz: vence hoy',
        'Netflix: vence en 3 días',
      ].join('\n'),
    });
  });
});

describe('hasUrgent', () => {
  it('returns true when an uncompleted item is overdue or due today', () => {
    const overdue = makeData([makeItem({ dueDate: '2026-12-21', completed: false })]);
    const dueToday = makeData([makeItem({ dueDate: '2026-12-22', completed: false })]);

    expect(hasUrgent(overdue, '2026-12-22')).toBe(true);
    expect(hasUrgent(dueToday, '2026-12-22')).toBe(true);
  });

  it('returns false when items are only in alert, upcoming, completed, or empty', () => {
    expect(hasUrgent(makeData([]), '2026-12-22')).toBe(false);
    expect(
      hasUrgent(
        makeData([
          makeItem({ id: '1', dueDate: '2026-12-20', completed: true }),
          makeItem({ id: '2', dueDate: '2026-12-22', completed: true }),
          makeItem({ id: '3', dueDate: '2026-12-23', leadDays: 3, completed: false }),
          makeItem({ id: '4', dueDate: '2026-12-30', leadDays: 3, completed: false }),
        ]),
        '2026-12-22',
      ),
    ).toBe(false);
  });
});

describe('configured daily time', () => {
  const at = (hour: number, minute: number) => new Date(2026, 11, 22, hour, minute, 0);
  const data = () => {
    const base = makeData([makeItem()]);
    return { ...base, settings: { ...base.settings, dailyTime: '14:30' } };
  };

  it('waits until that minute and does not repeat', () => {
    const before = data();
    expect(planNotification(before, at(14, 29)).message).toBeNull();
    const sent = planNotification(before, at(14, 30));
    expect(sent.message).not.toBeNull();
    expect(planNotification(sent.data, at(15, 0)).message).toBeNull();
  });
});
