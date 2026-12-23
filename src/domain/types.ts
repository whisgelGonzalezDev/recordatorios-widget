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
  /** Ids of the people who also get an email about it. */
  notify?: string[];
}

export type Draft = Omit<Item, 'id' | 'anchorDay' | 'completed' | 'pendingAnnounce'>;

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  defaultCurrency: string;
  autostart: boolean;
  dailyTime: string;
  defaultLeadDays: number;
  theme: Theme;
  backupDir: string | null;
  lastBackupDate: string | null;
  emailAlerts: boolean;
}

export type CategoryColor =
  | 'blue' | 'purple' | 'green' | 'red' | 'amber' | 'teal' | 'pink' | 'gray';

export type CategoryIcon =
  | 'card' | 'tv' | 'tag' | 'home' | 'bolt' | 'water' | 'wifi' | 'phone'
  | 'car' | 'health' | 'education' | 'shield' | 'gym' | 'gift' | 'bank' | 'cart';

export interface Category {
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
}

export interface Onboarding {
  seenRelease: string | null;
  baseRelease: string | null;
  doneSteps: string[];
  checklistDismissed: boolean;
}

export interface Person {
  id: string;
  name: string;
  email: string;
}

export interface AppData {
  version: 2;
  items: Item[];
  categories: Category[];
  people: Person[];
  settings: Settings;
  lastPaid: Item | null;
  lastDailyDate: string | null;
  onboarding: Onboarding;
}
