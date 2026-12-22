import { describe, expect, it } from 'vitest';
import { addItems, deleteItem, emptyData, payItem, undoPaid, updateItem } from './items';
import type { Draft } from './types';

const baseDraft: Draft = {
  name: 'Luz',
  category: 'Pago',
  dueDate: '2027-01-31',
  repeat: 'monthly',
  leadDays: 3,
  notes: '',
};

function makeDraft(overrides: Partial<Draft> = {}): Draft {
  return { ...baseDraft, ...overrides };
}

describe('emptyData', () => {
  it('returns default structure, categories, and settings', () => {
    expect(emptyData()).toEqual({
      version: 1,
      items: [],
      categories: ['Pago', 'Suscripción', 'Otro'],
      settings: { defaultCurrency: 'USD', autostart: true },
      lastPaid: null,
      lastDailyDate: null,
    });
  });
});

describe('addItems', () => {
  it('assigns unique ids, anchorDay from dueDate, completed false, and pendingAnnounce true', () => {
    const initial = emptyData();
    const next = addItems(initial, [
      makeDraft({ name: 'Luz', dueDate: '2027-01-31' }),
      makeDraft({ name: 'Agua', dueDate: '2027-02-05' }),
    ]);

    expect(initial.items).toEqual([]);
    expect(next.items).toHaveLength(2);
    expect(next.items[0].id).toBeTruthy();
    expect(next.items[1].id).toBeTruthy();
    expect(next.items[0].id).not.toBe(next.items[1].id);
    expect(next.items[0]).toMatchObject({
      name: 'Luz',
      dueDate: '2027-01-31',
      anchorDay: 31,
      completed: false,
      pendingAnnounce: true,
    });
    expect(next.items[1]).toMatchObject({
      name: 'Agua',
      dueDate: '2027-02-05',
      anchorDay: 5,
      completed: false,
      pendingAnnounce: true,
    });
  });

  it('adds new categories without duplicating existing or batch ones by case', () => {
    const initial = emptyData();
    const next = addItems(initial, [
      makeDraft({ category: 'pago' }),
      makeDraft({ category: 'Impuestos' }),
      makeDraft({ category: 'impuestos' }),
      makeDraft({ category: 'SUSCRIPCIÓN' }),
    ]);

    expect(initial.categories).toEqual(['Pago', 'Suscripción', 'Otro']);
    expect(next.categories).toEqual(['Pago', 'Suscripción', 'Otro', 'Impuestos']);
  });
});

describe('updateItem', () => {
  it('keeps anchorDay when dueDate is unchanged and recalculates it when dueDate changes', () => {
    const added = addItems(emptyData(), [makeDraft({ dueDate: '2027-01-31', repeat: 'monthly' })]);
    const paid = payItem(added, added.items[0].id);
    expect(paid.items[0].dueDate).toBe('2027-02-28');
    expect(paid.items[0].anchorDay).toBe(31);

    const sameDueDate = updateItem(
      paid,
      paid.items[0].id,
      makeDraft({ name: 'Luz hogar', dueDate: '2027-02-28', amount: 45 }),
    );
    expect(sameDueDate.items[0].anchorDay).toBe(31);
    expect(sameDueDate.items[0].name).toBe('Luz hogar');
    expect(sameDueDate.items[0].amount).toBe(45);

    const changedDueDate = updateItem(
      sameDueDate,
      sameDueDate.items[0].id,
      makeDraft({ name: 'Luz hogar', dueDate: '2027-03-15', amount: 45 }),
    );
    expect(changedDueDate.items[0].anchorDay).toBe(15);
    expect(changedDueDate.items[0].dueDate).toBe('2027-03-15');
  });

  it('clears lastPaid only when editing the lastPaid item', () => {
    const added = addItems(emptyData(), [
      makeDraft({ name: 'A' }),
      makeDraft({ name: 'B' }),
    ]);
    const [first, second] = added.items;
    const paid = payItem(added, first.id);
    expect(paid.lastPaid?.id).toBe(first.id);

    const afterOther = updateItem(paid, second.id, makeDraft({ name: 'B editado' }));
    expect(afterOther.lastPaid?.id).toBe(first.id);

    const afterTarget = updateItem(afterOther, first.id, makeDraft({ name: 'A editado' }));
    expect(afterTarget.lastPaid).toBeNull();
    expect(paid.items[0].name).toBe('A');
  });
});

describe('deleteItem', () => {
  it('removes the target item and clears lastPaid only if that item was deleted', () => {
    const added = addItems(emptyData(), [
      makeDraft({ name: 'A' }),
      makeDraft({ name: 'B' }),
    ]);
    const [first, second] = added.items;
    const paid = payItem(added, first.id);

    const afterOther = deleteItem(paid, second.id);
    expect(afterOther.items.map((item) => item.id)).toEqual([first.id]);
    expect(afterOther.lastPaid?.id).toBe(first.id);

    const afterTarget = deleteItem(afterOther, first.id);
    expect(afterTarget.items).toEqual([]);
    expect(afterTarget.lastPaid).toBeNull();
    expect(paid.items).toHaveLength(2);
  });
});

describe('payItem', () => {
  it('marks a non-repeating item as completed and stores pre-pay item in lastPaid', () => {
    const added = addItems(emptyData(), [
      makeDraft({ dueDate: '2026-12-01', repeat: 'none' }),
    ]);
    const original = added.items[0];
    const paid = payItem(added, original.id);

    expect(original.completed).toBe(false);
    expect(paid.items[0].completed).toBe(true);
    expect(paid.items[0].dueDate).toBe('2026-12-01');
    expect(paid.lastPaid).toEqual(original);
  });

  it('advances repeating items from dueDate rather than today while keeping anchorDay', () => {
    const added = addItems(emptyData(), [
      makeDraft({ dueDate: '2020-01-31', repeat: 'monthly' }),
    ]);
    const original = added.items[0];
    const paidOnce = payItem(added, original.id);

    expect(paidOnce.items[0].completed).toBe(false);
    expect(paidOnce.items[0].dueDate).toBe('2020-02-29');
    expect(paidOnce.items[0].anchorDay).toBe(31);
    expect(paidOnce.lastPaid).toEqual(original);

    const paidTwice = payItem(paidOnce, original.id);
    expect(paidTwice.items[0].dueDate).toBe('2020-03-31');
    expect(paidTwice.lastPaid).toEqual(paidOnce.items[0]);
  });
});

describe('undoPaid', () => {
  it('restores a non-repeating item and clears lastPaid', () => {
    const added = addItems(emptyData(), [
      makeDraft({ dueDate: '2026-12-01', repeat: 'none' }),
    ]);
    const paid = payItem(added, added.items[0].id);
    const undone = undoPaid(paid);

    expect(undone.items[0]).toEqual(added.items[0]);
    expect(undone.lastPaid).toBeNull();
    expect(paid.items[0].completed).toBe(true);
  });

  it('restores a repeating item to its previous dueDate and clears lastPaid', () => {
    const added = addItems(emptyData(), [
      makeDraft({ dueDate: '2027-01-31', repeat: 'monthly' }),
    ]);
    const paid = payItem(added, added.items[0].id);
    expect(paid.items[0].dueDate).toBe('2027-02-28');

    const undone = undoPaid(paid);
    expect(undone.items[0]).toEqual(added.items[0]);
    expect(undone.lastPaid).toBeNull();
  });

  it('returns data unchanged when lastPaid is null', () => {
    const initial = emptyData();
    expect(undoPaid(initial)).toEqual(initial);
  });
});
