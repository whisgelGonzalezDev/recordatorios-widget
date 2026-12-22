import { addPeriod } from './dates';
import type { AppData, Draft, Item } from './types';

const INITIAL_CATEGORIES = ['Pago', 'Suscripción', 'Otro'];

function dayOfMonth(date: string): number {
  return Number(date.split('-')[2]);
}

function resolveCategory(
  categories: string[],
  rawCategory: string,
): { category: string; categories: string[] } {
  const key = rawCategory.toLowerCase();
  const existing = categories.find((entry) => entry.toLowerCase() === key);
  if (existing !== undefined) {
    return { category: existing, categories };
  }
  return { category: rawCategory, categories: [...categories, rawCategory] };
}

export function emptyData(): AppData {
  return {
    version: 1,
    items: [],
    categories: [...INITIAL_CATEGORIES],
    settings: {
      defaultCurrency: 'USD',
      autostart: true,
    },
    lastPaid: null,
    lastDailyDate: null,
  };
}

export function addItems(data: AppData, drafts: Draft[]): AppData {
  if (drafts.length === 0) return data;

  let categories = data.categories;
  const added: Item[] = drafts.map((draft) => {
    const resolved = resolveCategory(categories, draft.category);
    categories = resolved.categories;
    return {
      ...draft,
      id: crypto.randomUUID(),
      category: resolved.category,
      anchorDay: dayOfMonth(draft.dueDate),
      completed: false,
      pendingAnnounce: true,
    };
  });

  return {
    ...data,
    items: [...data.items, ...added],
    categories,
  };
}

export function updateItem(data: AppData, id: string, draft: Draft): AppData {
  const existing = data.items.find((item) => item.id === id);
  if (existing === undefined) return data;

  const resolved = resolveCategory(data.categories, draft.category);
  const dueDateChanged = draft.dueDate !== existing.dueDate;
  const repeatChanged = draft.repeat !== existing.repeat;
  const leadDaysChanged = draft.leadDays !== existing.leadDays;

  const updated: Item = {
    ...draft,
    id: existing.id,
    category: resolved.category,
    anchorDay:
      dueDateChanged || repeatChanged
        ? dayOfMonth(draft.dueDate)
        : existing.anchorDay,
    completed: dueDateChanged ? false : existing.completed,
    pendingAnnounce:
      dueDateChanged || leadDaysChanged ? true : existing.pendingAnnounce,
  };

  return {
    ...data,
    items: data.items.map((item) => (item.id === id ? updated : item)),
    categories: resolved.categories,
    lastPaid: data.lastPaid?.id === id ? null : data.lastPaid,
  };
}

export function deleteItem(data: AppData, id: string): AppData {
  if (!data.items.some((item) => item.id === id)) return data;

  return {
    ...data,
    items: data.items.filter((item) => item.id !== id),
    lastPaid: data.lastPaid?.id === id ? null : data.lastPaid,
  };
}

export function payItem(data: AppData, id: string): AppData {
  const existing = data.items.find((item) => item.id === id);
  if (existing === undefined) return data;

  const updated: Item =
    existing.repeat === 'none'
      ? { ...existing, completed: true }
      : { ...existing, dueDate: addPeriod(existing.dueDate, existing.repeat, existing.anchorDay) };

  return {
    ...data,
    items: data.items.map((item) => (item.id === id ? updated : item)),
    lastPaid: existing,
  };
}

export function undoPaid(data: AppData): AppData {
  if (data.lastPaid === null) return data;

  const restored = data.lastPaid;
  return {
    ...data,
    items: data.items.map((item) => (item.id === restored.id ? restored : item)),
    lastPaid: null,
  };
}
