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
  dayPlanner: boolean;
  workStart: string;
  workEnd: string;
  /** 0 is Sunday. */
  workDays: number[];
  idleMinutes: number;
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

export interface Task {
  id: string;
  name: string;
  date: string;
  estimateMin: number;
  extraMin: number;
  /** Time already banked; the running stretch is counted from startedAt. */
  spentMs: number;
  startedAt: number | null;
  done: boolean;
  closed: 'carried' | 'dropped' | null;
  planned: boolean;
  /** Highest notice sent and highest one answered. */
  warned: number;
  seen: number;
  seenAt: number;
  awaySince: number | null;
  /** Absent time still waiting for the person to say whether it counts. */
  awayMs: number;
}

export interface AppData {
  version: 2;
  items: Item[];
  categories: Category[];
  people: Person[];
  tasks: Task[];
  dayPromptDate: string | null;
  summaryPromptDate: string | null;
  settings: Settings;
  lastPaid: Item | null;
  lastDailyDate: string | null;
  onboarding: Onboarding;
}
