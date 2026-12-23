import { describe, expect, it } from 'vitest';
import { parseData } from '../storage';
import { backupContent, restoreData } from './backup';
import { addItems, emptyData, updateItem } from './items';
import { isEmail, removePerson, savePerson } from './people';
import type { AppData, Draft } from './types';

const draft: Draft = { name: 'Nube', category: 'Pago', dueDate: '2027-01-10', repeat: 'monthly', leadDays: 3, notes: '' };

function withPerson(name = 'Ana', email = 'ana@example.com'): AppData {
  const result = savePerson(emptyData(), { name, email });
  if ('error' in result) throw new Error(result.error);
  return result.data;
}

describe('people', () => {
  it('saves a trimmed person', () => {
    expect(withPerson('  Ana ', ' ana@example.com ').people).toEqual([
      { id: expect.any(String), name: 'Ana', email: 'ana@example.com' },
    ]);
  });

  it('rejects an empty name, a bad address and a repeated one', () => {
    expect(savePerson(emptyData(), { name: ' ', email: 'a@b.co' })).toHaveProperty('error');
    expect(savePerson(emptyData(), { name: 'A', email: 'a@b' })).toHaveProperty('error');
    expect(savePerson(withPerson(), { name: 'B', email: 'ANA@example.com' })).toHaveProperty('error');
  });

  it('accepts a single address only', () => {
    expect(isEmail('a@b.co')).toBe(true);
    for (const bad of ['a@b.co,c@d.co', 'a@b.co;c@d.co', 'a b@c.co', 'a@b']) expect(isEmail(bad)).toBe(false);
  });

  it('edits without duplicating', () => {
    const data = withPerson();
    const result = savePerson(data, { id: data.people[0].id, name: 'Ana M', email: 'ana@example.com' });
    expect('data' in result && result.data.people.map((p) => p.name)).toEqual(['Ana M']);
  });

  it('unmarks a removed person everywhere', () => {
    const base = withPerson();
    const id = base.people[0].id;
    let data = addItems(base, [{ ...draft, notify: [id] }]);
    data = { ...data, lastPaid: data.items[0] };
    const next = removePerson(data, id);
    expect(next.people).toEqual([]);
    expect(next.items[0].notify).toEqual([]);
    expect(next.lastPaid?.notify).toEqual([]);
  });

  it('reads data without people and drops broken entries', () => {
    const { people: _people, ...old } = emptyData();
    expect(parseData(JSON.stringify(old)).people).toEqual([]);
    const raw = JSON.stringify({ ...emptyData(), people: [null, { id: '1', name: 'A' }, { id: '2', name: 'B', email: 'b@c.co' }] });
    expect(parseData(raw).people).toEqual([{ id: '2', name: 'B', email: 'b@c.co' }]);
  });

  it('travels in copies, and an old copy keeps the current people', () => {
    const data = withPerson();
    expect(backupContent(data)).not.toBe(backupContent(emptyData()));
    expect(restoreData(data, emptyData()).people).toEqual(data.people);
  });

  it('marking someone does not announce the reminder again', () => {
    let data = addItems(withPerson(), [draft]);
    data = { ...data, items: [{ ...data.items[0], pendingAnnounce: false }] };
    const next = updateItem(data, data.items[0].id, { ...draft, notify: [data.people[0].id] });
    expect(next.items[0].notify).toEqual([data.people[0].id]);
    expect(next.items[0].pendingAnnounce).toBe(false);
  });
});
