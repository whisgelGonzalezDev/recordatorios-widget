export type Repeat = 'none' | 'weekly' | 'monthly' | 'yearly';

export interface Item {
  id: string;
  name: string;
  category: string;
  dueDate: string;
  anchorDay: number;
  repeat: Repeat;
  amount?: number;
  currency?: string;
  leadDays: number;
  notes: string;
  completed: boolean;
  pendingAnnounce: boolean;
}

export type Draft = Omit<Item, 'id' | 'anchorDay' | 'completed' | 'pendingAnnounce'>;

export interface Settings {
  defaultCurrency: string;
  autostart: boolean;
}

export interface AppData {
  version: 1;
  items: Item[];
  categories: string[];
  settings: Settings;
  lastPaid: Item | null;
  lastDailyDate: string | null;
}
