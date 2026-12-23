import { daysBetween, status, todayISO } from './dates';
import type { AppData, Item } from './types';

const MAX_BODY_LINES = 4;

export interface NotificationMessage {
  title: string;
  body: string;
}

export interface NotificationPlan {
  message: NotificationMessage | null;
  data: AppData;
}

function isInAlert(item: Item, today: string): boolean {
  const itemStatus = status(item, today);
  return itemStatus === 'overdue' || itemStatus === 'today' || itemStatus === 'alert';
}

function formatDayCount(days: number): string {
  return `${days} ${days === 1 ? 'día' : 'días'}`;
}

function formatItemLine(item: Item, today: string): string {
  const remaining = daysBetween(today, item.dueDate);
  if (remaining < 0) {
    return `${item.name}: venció hace ${formatDayCount(Math.abs(remaining))}`;
  }
  if (remaining === 0) {
    return `${item.name}: vence hoy`;
  }
  return `${item.name}: vence en ${formatDayCount(remaining)}`;
}

function buildMessage(items: Item[], today: string): NotificationMessage {
  const sorted = [...items].sort(
    (a, b) =>
      a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name, 'es'),
  );
  const lines = sorted.slice(0, MAX_BODY_LINES).map((item) => formatItemLine(item, today));
  const extra = sorted.length - lines.length;
  if (extra > 0) {
    lines.push(`y ${extra} más`);
  }

  return {
    title: `Recordatorios: ${sorted.length} por atender`,
    body: lines.join('\n'),
  };
}

export function hasUrgent(data: AppData, today: string): boolean {
  return data.items.some((item) => {
    const itemStatus = status(item, today);
    return itemStatus === 'overdue' || itemStatus === 'today';
  });
}

export function planNotification(data: AppData, now: Date): NotificationPlan {
  const today = todayISO(now);
  const hasPending = data.items.some((item) => item.pendingAnnounce);
  const [hour, minute] = data.settings.dailyTime.split(':').map(Number);
  const dailyEligible =
    now.getHours() * 60 + now.getMinutes() >= hour * 60 + minute && data.lastDailyDate !== today;

  const alertItems = data.items.filter((item) => isInAlert(item, today));
  const sendDaily = dailyEligible && alertItems.length > 0;
  const targets = sendDaily
    ? alertItems
    : data.items.filter((item) => item.pendingAnnounce && isInAlert(item, today));

  const message = targets.length > 0 ? buildMessage(targets, today) : null;
  const nextLastDailyDate = sendDaily ? today : data.lastDailyDate;

  if (!hasPending && nextLastDailyDate === data.lastDailyDate) {
    // Preserve reference identity so callers skip redundant saves and re-checks.
    return { message, data };
  }

  const items = hasPending
    ? data.items.map((item) =>
        item.pendingAnnounce ? { ...item, pendingAnnounce: false } : item,
      )
    : data.items;

  return {
    message,
    data: {
      ...data,
      items,
      lastDailyDate: nextLastDailyDate,
    },
  };
}
