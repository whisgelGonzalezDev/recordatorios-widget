import { todayISO } from './dates';
import type { AppData, Task } from './types';

const MIN = 60_000;
const WARN_BEFORE_MIN = 15;
const SHORT_TASK_MIN = 30;

export interface Workday {
  data: AppData;
  message: { title: string; body: string } | null;
  openWindow: boolean;
  screen: 'day' | 'summary' | null;
}

export const targetMin = (task: Task) => task.estimateMin + task.extraMin;

export function elapsedMs(task: Task, now: number): number {
  const live = task.startedAt === null ? 0 : now - task.startedAt;
  return Math.max(0, task.spentMs + live);
}

export const isOpen = (task: Task) => !task.done && task.closed === null;

export const pendingBefore = (data: AppData, date: string) =>
  data.tasks.filter((t) => t.date < date && isOpen(t));

function newTask(name: string, estimateMin: number, date: string, planned: boolean): Task {
  return {
    id: crypto.randomUUID(), name, date, estimateMin, extraMin: 0, spentMs: 0, startedAt: null,
    done: false, closed: null, planned, warned: 0, seen: 0, seenAt: 0, awaySince: null, awayMs: 0,
  };
}

export function addTask(data: AppData, name: string, estimateMin: number, date: string): AppData {
  const clean = name.trim();
  if (clean === '') return data;
  const begun = data.tasks.some((t) => t.date === date && (t.startedAt !== null || t.spentMs > 0));
  return { ...data, tasks: [...data.tasks, newTask(clean, estimateMin, date, !begun)] };
}

function change(data: AppData, id: string, update: (task: Task) => Task): AppData {
  if (!data.tasks.some((t) => t.id === id)) return data;
  return { ...data, tasks: data.tasks.map((t) => (t.id === id ? update(t) : t)) };
}

/** An action can arrive before the next check has noticed that the person had been away. */
function stopped(task: Task, now: number, idleMinutes: number): Task {
  if (task.startedAt === null) return task;
  const since = task.awaySince ?? (now - task.seenAt >= idleMinutes * MIN ? task.seenAt : null);
  const awayMs = task.awayMs + (since === null ? 0 : Math.max(0, now - Math.max(since, task.startedAt)));
  return { ...task, spentMs: elapsedMs(task, now), startedAt: null, awaySince: null, awayMs };
}

/** Time that certainly counts: an unanswered absence is left out until the person decides. */
const workedMs = (task: Task, now: number) => Math.max(0, elapsedMs(task, now) - task.awayMs);

export function startTask(data: AppData, id: string, now: number): AppData {
  if (!data.tasks.some((t) => t.id === id)) return data;
  return {
    ...data,
    tasks: data.tasks.map((t) => {
      if (t.id !== id) return stopped(t, now, data.settings.idleMinutes);
      return t.startedAt !== null ? t : { ...t, done: false, startedAt: now, seenAt: now };
    }),
  };
}

export const pauseTask = (data: AppData, id: string, now: number) =>
  change(data, id, (t) => stopped(t, now, data.settings.idleMinutes));

export const toggleDone = (data: AppData, id: string, now: number) =>
  change(data, id, (t) => ({ ...stopped(t, now, data.settings.idleMinutes), done: !t.done }));

export const removeTask = (data: AppData, id: string): AppData =>
  data.tasks.some((t) => t.id === id)
    ? { ...data, tasks: data.tasks.filter((t) => t.id !== id) }
    : data;

/** Level 1 is left as sent: after adding time only the new end is worth a notice. */
export const extendTask = (data: AppData, id: string, minutes: number, now: number) =>
  change(data, id, (t) => {
    // Past the end already, the added minutes count from now or the notice would fire again at once.
    const overrun = Math.ceil(elapsedMs(t, now) / MIN) - t.estimateMin;
    return { ...t, extraMin: Math.max(t.extraMin, overrun) + minutes, warned: 1, seen: 1 };
  });

export const acknowledge = (data: AppData, id: string) =>
  change(data, id, (t) => ({ ...t, seen: t.warned }));

export const keepAway = (data: AppData, id: string) =>
  change(data, id, (t) => ({ ...t, awayMs: 0 }));

export const discardAway = (data: AppData, id: string, now: number) =>
  change(data, id, (t) => {
    const next = { ...t, spentMs: t.spentMs - t.awayMs, awayMs: 0 };
    // Only notices that the removed time had triggered are due again.
    const used = elapsedMs(next, now) / MIN;
    const reached = used >= targetMin(next) ? 2 : used >= firstNoticeMin(next) ? 1 : 0;
    return { ...next, warned: Math.min(t.warned, reached), seen: Math.min(t.seen, reached) };
  });

/**
 * Two signs of absence: no input for a while, or a hole between checks (suspended or switched off,
 * where the input clock cannot be trusted).
 */
export function tickRunning(data: AppData, now: number, idleMs: number): AppData {
  const task = data.tasks.find((t) => t.startedAt !== null);
  if (task === undefined) return data;

  const limit = data.settings.idleMinutes * MIN;
  const gone = idleMs >= limit;
  let { awaySince, awayMs } = task;
  if (awaySince === null && (gone || now - task.seenAt >= limit)) {
    const from = gone ? Math.min(now - idleMs, task.seenAt) : task.seenAt;
    awaySince = Math.max(from, task.startedAt as number);
  }
  if (awaySince !== null && !gone) {
    awayMs += Math.max(0, now - idleMs - awaySince);
    awaySince = null;
  }
  return change(data, task.id, (t) => ({ ...t, seenAt: now, awaySince, awayMs }));
}

const minutesOf = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

function weekday(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function nextWorkday(date: string, workDays: number[]): string {
  const [year, month, day] = date.split('-').map(Number);
  for (let step = 1; step <= 7; step++) {
    const next = new Date(Date.UTC(year, month - 1, day + step)).toISOString().slice(0, 10);
    if (workDays.length === 0 || workDays.includes(weekday(next))) return next;
  }
  return date;
}

function firstNoticeMin(task: Task): number {
  const target = targetMin(task);
  return target <= SHORT_TASK_MIN ? Math.ceil(target / 2) : target - WARN_BEFORE_MIN;
}

interface Notice {
  level: 1 | 2;
  title: string;
  body: string;
}

function dueNotice(task: Task, now: number): Notice | null {
  const target = targetMin(task);
  const used = elapsedMs(task, now) / MIN;
  if (used >= target) {
    return task.warned >= 2
      ? null
      : { level: 2, title: 'Se cumplió el tiempo', body: `${task.name}: ¿ya terminaste?` };
  }
  if (task.warned >= 1 || used < firstNoticeMin(task)) return null;
  const left = Math.ceil(target - used);
  return { level: 1, title: `Te quedan ${left} min`, body: `${task.name}: ¿cómo vas?` };
}

export function planWorkday(current: AppData, now: Date, idleMs: number): Workday {
  const time = now.getTime();
  let data = tickRunning(current, time, idleMs);
  const result: Workday = { data, message: null, openWindow: false, screen: null };
  const returned = data.tasks.find(
    (t) => t.awayMs > 0 && current.tasks.some((old) => old.id === t.id && old.awayMs === 0),
  );
  if (returned !== undefined) {
    result.message = { title: '¿Cuento ese tiempo?', body: `Estuviste fuera con ${returned.name} activa.` };
    result.openWindow = true;
    result.screen = 'day';
  }

  const task = data.tasks.find((t) => t.startedAt !== null);
  if (task !== undefined && task.awaySince === null && task.awayMs === 0) {
    const notice = dueNotice(task, time);
    if (notice !== null) {
      data = change(data, task.id, (t) => ({ ...t, warned: notice.level }));
      result.message = { title: notice.title, body: notice.body };
      if (notice.level === 2) {
        result.openWindow = true;
        result.screen = 'day';
      }
    }
  }

  const { dayPlanner, workStart, workEnd, workDays } = data.settings;
  const today = todayISO(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  if (data.onboarding.seenRelease === null) {
    // The welcome of a new install is not interrupted.
    if (data.dayPromptDate !== today) data = { ...data, dayPromptDate: today };
  } else if (dayPlanner && workDays.includes(weekday(today))) {
    const start = minutesOf(workStart);
    const end = minutesOf(workEnd);
    if (minute >= start && minute < end && data.dayPromptDate !== today) {
      data = { ...data, dayPromptDate: today };
      result.message ??= { title: 'Empieza tu día', body: 'Anota lo que vas a hacer hoy.' };
      result.openWindow = true;
      result.screen = 'day';
    } else if (minute >= end && data.summaryPromptDate !== today) {
      // Marked even with nothing to show, so a task added later does not yank the screen away.
      data = { ...data, summaryPromptDate: today };
      if (data.tasks.some((t) => t.date === today)) {
        result.message ??= { title: 'Fin de la jornada', body: 'Mira cómo te fue hoy.' };
        result.openWindow = true;
        result.screen = 'summary';
      }
    }
  }

  result.data = data;
  return result;
}

export function carryOver(data: AppData, ids: string[], date: string, now: number): AppData {
  const left = data.tasks.filter((t) => ids.includes(t.id) && isOpen(t));
  if (left.length === 0) return data;
  const copies = left.map((t) => {
    const settled = stopped(t, now, data.settings.idleMinutes);
    const remaining = targetMin(t) - Math.round(workedMs(settled, now) / MIN);
    return newTask(t.name, Math.max(remaining, 15), date, true);
  });
  const tasks = data.tasks.map((t) =>
    left.includes(t)
      ? { ...stopped(t, now, data.settings.idleMinutes), closed: 'carried' as const }
      : t,
  );
  return { ...data, tasks: [...tasks, ...copies] };
}

export function dropTasks(data: AppData, ids: string[], now: number): AppData {
  if (!data.tasks.some((t) => ids.includes(t.id) && isOpen(t))) return data;
  return {
    ...data,
    tasks: data.tasks.map((t) =>
      ids.includes(t.id) && isOpen(t)
        ? { ...stopped(t, now, data.settings.idleMinutes), closed: 'dropped' as const }
        : t,
    ),
  };
}

export function summarize(data: AppData, date: string, now: number) {
  const tasks = data.tasks.filter((t) => t.date === date);
  const rows = tasks.map((t) => {
    const realMin = Math.round(workedMs(t, now) / MIN);
    return {
      id: t.id, name: t.name, done: t.done, planned: t.planned,
      estimateMin: t.estimateMin, realMin, diffMin: realMin - t.estimateMin,
    };
  });
  return {
    rows,
    total: tasks.length,
    done: tasks.filter((t) => t.done).length,
    unplanned: tasks.filter((t) => !t.planned).length,
    plannedMin: rows.filter((r) => r.planned).reduce((sum, r) => sum + r.estimateMin, 0),
    workedMin: rows.reduce((sum, r) => sum + r.realMin, 0),
  };
}
