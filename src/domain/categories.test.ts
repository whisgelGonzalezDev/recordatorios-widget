import { describe, expect, it } from 'vitest';
import { addCategory, countByCategory, deleteCategory, ensureCategory, updateCategory } from './categories';
import { addItems, emptyData, payItem } from './items';
import type { AppData, Draft } from './types';

const draft = (category: string): Draft => ({
  name: 'Luz', category, dueDate: '2027-01-10', repeat: 'monthly', leadDays: 3, notes: '',
});
const ok = (r: { data: AppData } | { error: string }): AppData => {
  if ('error' in r) throw new Error(r.error);
  return r.data;
};

describe('categories', () => {
  it('rejects empty and duplicate names', () => {
    const data = emptyData();
    expect(addCategory(data, { name: '  ', color: 'red', icon: 'home' })).toHaveProperty('error');
    expect(addCategory(data, { name: 'pago', color: 'red', icon: 'home' })).toHaveProperty('error');
    expect(updateCategory(data, 'Pago', { name: 'otro', color: 'red', icon: 'home' })).toHaveProperty('error');
  });

  it('allows changing only the casing of a name', () => {
    const next = ok(updateCategory(emptyData(), 'Pago', { name: 'pago', color: 'blue', icon: 'card' }));
    expect(next.categories[0].name).toBe('pago');
  });

  it('renames items and lastPaid with the category', () => {
    let data = addItems(emptyData(), [draft('Pago')]);
    data = payItem(data, data.items[0].id);
    const next = ok(updateCategory(data, 'Pago', { name: 'Servicios', color: 'teal', icon: 'bolt' }));
    expect(next.items[0].category).toBe('Servicios');
    expect(next.lastPaid?.category).toBe('Servicios');
    expect(countByCategory(next, 'servicios')).toBe(1);
  });

  it('keeps Otro unrenamable and undeletable but recolorable', () => {
    const data = emptyData();
    expect(updateCategory(data, 'Otro', { name: 'Varios', color: 'green', icon: 'tag' })).toHaveProperty('error');
    expect(deleteCategory(data, 'Otro')).toBe(data);
    const next = ok(updateCategory(data, 'Otro', { name: 'Otro', color: 'pink', icon: 'gift' }));
    expect(next.categories[2]).toEqual({ name: 'Otro', color: 'pink', icon: 'gift' });
  });

  it('moves items to Otro when deleting', () => {
    let data = addItems(emptyData(), [draft('Pago')]);
    data = payItem(data, data.items[0].id);
    const next = deleteCategory(data, 'Pago');
    expect(next.categories.map((c) => c.name)).toEqual(['Suscripción', 'Otro']);
    expect(next.items[0].category).toBe('Otro');
    expect(next.lastPaid?.category).toBe('Otro');
  });

  it('reuses by case and gives new categories a free color and tag icon', () => {
    const base = emptyData().categories;
    expect(ensureCategory(base, 'PAGO')).toEqual({ name: 'Pago', categories: base });
    const added = ensureCategory(base, 'Impuestos');
    expect(added.categories[3]).toEqual({ name: 'Impuestos', color: 'red', icon: 'tag' });
    let many = base;
    for (let i = 0; i < 9; i++) many = ensureCategory(many, `C${i}`).categories;
    expect(many).toHaveLength(12);
    expect(many.every((c) => c.color)).toBe(true);
  });
});
