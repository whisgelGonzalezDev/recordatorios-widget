import type { AppData, Item, Person } from './types';

/** Commas and semicolons are excluded: MailApp would read them as several recipients. */
export function isEmail(value: string): boolean {
  return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(value);
}

export function savePerson(
  data: AppData,
  input: { id?: string; name: string; email: string },
): { data: AppData } | { error: string } {
  const name = input.name.trim();
  const email = input.email.trim();
  if (name === '') return { error: 'Escribe el nombre.' };
  if (!isEmail(email)) return { error: 'Ese correo no es válido.' };
  const taken = data.people.some((p) => p.id !== input.id && p.email.toLowerCase() === email.toLowerCase());
  if (taken) return { error: 'Ese correo ya está en la lista.' };

  const person: Person = { id: input.id ?? crypto.randomUUID(), name, email };
  const people = data.people.some((p) => p.id === person.id)
    ? data.people.map((p) => (p.id === person.id ? person : p))
    : [...data.people, person];
  return { data: { ...data, people } };
}

export function removePerson(data: AppData, id: string): AppData {
  const unmark = (item: Item): Item =>
    item.notify?.includes(id) ? { ...item, notify: item.notify.filter((x) => x !== id) } : item;
  return {
    ...data,
    people: data.people.filter((p) => p.id !== id),
    items: data.items.map(unmark),
    lastPaid: data.lastPaid === null ? null : unmark(data.lastPaid),
  };
}
