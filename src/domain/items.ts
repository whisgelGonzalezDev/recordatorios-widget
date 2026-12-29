import { defaultCategories, ensureCategory } from './categories';
import { addPeriod } from './dates';
import type { AppData, Draft, Item } from './types';

function dayOfMonth(date: string): number {
  return Number(date.split('-')[2]);
}

export function emptyData(): AppData {
  return {
    version: 2,
    items: [],
    categories: defaultCategories(),
    people: [],
    tasks: [],
    dayPromptDate: null,
    summaryPromptDate: null,
    settings: {
      defaultCurrency: 'USD',
      autostart: true,
      dailyTime: '09:00',
      defaultLeadDays: 3,
      theme: 'system',
      backupDir: null,
      lastBackupDate: null,
      emailAlerts: false,
      dayPlanner: true,
      workStart: '08:00',
      workEnd: '17:00',
      workDays: [1, 2, 3, 4, 5],
      idleMinutes: 10,
    },
    lastPaid: null,
    lastDailyDate: null,
    onboarding: { seenRelease: null, baseRelease: null, doneSteps: [], checklistDismissed: false },
  };
}

export function addItems(data: AppData, drafts: Draft[]): AppData {
  if (drafts.length === 0) return data;

  let categories = data.categories;
  const added: Item[] = drafts.map((draft) => {
    const resolved = ensureCategory(categories, draft.category);
    categories = resolved.categories;
    return {
      ...draft,
      id: crypto.randomUUID(),
      category: resolved.name,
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

  const resolved = ensureCategory(data.categories, draft.category);
  const dueDateChanged = draft.dueDate !== existing.dueDate;
  const repeatChanged = draft.repeat !== existing.repeat;
  const leadDaysChanged = draft.leadDays !== existing.leadDays;

  const updated: Item = {
    ...draft,
    id: existing.id,
    category: resolved.name,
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
