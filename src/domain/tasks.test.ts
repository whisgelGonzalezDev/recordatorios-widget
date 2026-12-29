import { describe, expect, it } from 'vitest';
import { emptyData } from './items';
import {
  addTask, carryOver, discardAway, dropTasks, elapsedMs, extendTask, keepAway, nextWorkday,
  pauseTask, planWorkday, removeTask, startTask, summarize, tickRunning, toggleDone,
  acknowledge, pendingBefore,
} from './tasks';
import type { AppData } from './types';

const MIN = 60_000;
// Monday 2026-12-28 09:00 local time.
const T0 = new Date(2026, 11, 28, 9, 0).getTime();
const TODAY = '2026-12-28';

const at = (minutes: number) => T0 + minutes * MIN;

function withTask(estimateMin = 60, data: AppData = emptyData()): AppData {
  return addTask(data, 'Informe', estimateMin, TODAY);
}
const first = (d: AppData) => d.tasks[0];
const running = (estimateMin = 60) => {
  const d = withTask(estimateMin);
  return startTask(d, first(d).id, T0);
};

describe('tasks', () => {
  it('ignores a blank name', () => {
    const data = emptyData();
    expect(addTask(data, '   ', 30, TODAY)).toBe(data);
  });

  it('keeps a single task running', () => {
    let d = addTask(withTask(), 'Llamada', 15, TODAY);
    d = startTask(d, d.tasks[0].id, T0);
    d = startTask(d, d.tasks[1].id, at(10));
    expect(d.tasks[0].startedAt).toBeNull();
    expect(elapsedMs(d.tasks[0], at(30))).toBe(10 * MIN);
    expect(elapsedMs(d.tasks[1], at(30))).toBe(20 * MIN);
  });

  it('marks tasks added after work began as unplanned', () => {
    const d = addTask(running(), 'Urgencia', 15, TODAY);
    expect(d.tasks.map((t) => t.planned)).toEqual([true, false]);
  });

  it('stops the clock when done and can reopen', () => {
    let d = running();
    d = toggleDone(d, first(d).id, at(25));
    expect(first(d)).toMatchObject({ done: true, startedAt: null, spentMs: 25 * MIN });
    expect(first(toggleDone(d, first(d).id, at(40))).done).toBe(false);
  });

  it('pauses and removes', () => {
    let d = running();
    d = pauseTask(d, first(d).id, at(5));
    expect(elapsedMs(first(d), at(60))).toBe(5 * MIN);
    expect(removeTask(d, first(d).id).tasks).toEqual([]);
  });
});

describe('absence', () => {
  const active = (d: AppData, minute: number, idleMin = 0) => tickRunning(d, at(minute), idleMin * MIN);

  function steady(d: AppData, until: number): AppData {
    for (let m = 1; m <= until; m++) d = active(d, m);
    return d;
  }

  it('records nothing while the person is present', () => {
    expect(first(steady(running(), 20)).awayMs).toBe(0);
  });

  it('measures idle time from the last input', () => {
    let d = steady(running(), 5);
    for (let m = 6; m <= 45; m++) d = active(d, m, m - 5);
    expect(first(d).awaySince).toBe(at(5));
    d = active(d, 46);
    expect(first(d)).toMatchObject({ awaySince: null, awayMs: 41 * MIN });
  });

  it('catches a suspended or closed PC by the gap between checks', () => {
    const d = active(steady(running(), 5), 65);
    expect(first(d).awayMs).toBe(60 * MIN);
  });

  it('discards or keeps the away time', () => {
    const d = active(steady(running(), 5), 65);
    const id = first(d).id;
    expect(elapsedMs(first(discardAway(d, id)), at(65))).toBe(5 * MIN);
    expect(elapsedMs(first(keepAway(d, id)), at(65))).toBe(65 * MIN);
  });

  it('can still discard after pausing', () => {
    let d = active(steady(running(), 5), 65);
    d = pauseTask(d, first(d).id, at(66));
    expect(first(discardAway(d, first(d).id)).spentMs).toBe(6 * MIN);
  });

  it('returns the same object when nothing is running', () => {
    const data = withTask();
    expect(tickRunning(data, T0, 0)).toBe(data);
  });
});

describe('notices', () => {
  const plan = (d: AppData, minute: number) => {
    const settings = { ...d.settings, dayPlanner: false };
    return planWorkday({ ...d, settings }, new Date(at(minute)), 0);
  };
  const steady = (d: AppData, until: number) => {
    const messages: string[] = [];
    let open = false;
    for (let m = 1; m <= until; m++) {
      const result = plan(d, m);
      d = result.data;
      if (result.message) messages.push(`${m}: ${result.message.title}`);
      open ||= result.openWindow;
    }
    return { d, messages, open };
  };

  it('warns 15 minutes before and again when the time is up, then opens the window', () => {
    const result = steady(running(60), 90);
    expect(result.messages).toEqual(['45: Te quedan 15 min', '60: Se cumplió el tiempo']);
    expect(result.open).toBe(true);
  });

  it('warns at half time for short tasks', () => {
    expect(steady(running(30), 20).messages).toEqual(['15: Te quedan 15 min']);
    expect(steady(running(15), 10).messages).toEqual(['8: Te quedan 7 min']);
  });

  it('only warns at the new end after extending', () => {
    let d = steady(running(60), 60).d;
    d = extendTask(d, first(d).id, 15);
    const messages: number[] = [];
    for (let m = 61; m <= 80; m++) {
      const result = plan(d, m);
      d = result.data;
      if (result.message) messages.push(m);
    }
    expect(messages).toEqual([75]);
  });

  it('remembers that a notice was answered', () => {
    let d = steady(running(60), 45).d;
    expect(first(d).warned).toBeGreaterThan(first(d).seen);
    d = acknowledge(d, first(d).id);
    expect(first(d).seen).toBe(first(d).warned);
  });

  it('stays quiet while there is unresolved away time', () => {
    const result = plan(steady(running(60), 5).d, 70);
    expect(result.message).toBeNull();
  });
});

describe('workday', () => {
  const plan = (d: AppData, date: Date) => planWorkday(d, date, 0);

  it('opens once per workday inside working hours', () => {
    const early = plan(emptyData(), new Date(2026, 11, 28, 7, 59));
    expect(early.openWindow).toBe(false);
    const start = plan(emptyData(), new Date(2026, 11, 28, 8, 0));
    expect(start).toMatchObject({ openWindow: true, screen: 'day' });
    expect(plan(start.data, new Date(2026, 11, 28, 10, 0)).openWindow).toBe(false);
  });

  it('skips rest days, late starts and when turned off', () => {
    expect(plan(emptyData(), new Date(2026, 11, 27, 9, 0)).openWindow).toBe(false);
    expect(plan(emptyData(), new Date(2026, 11, 28, 18, 0)).openWindow).toBe(false);
    const off = emptyData();
    off.settings.dayPlanner = false;
    expect(plan(off, new Date(2026, 11, 28, 9, 0)).openWindow).toBe(false);
  });

  it('offers the summary once at the end of a day with tasks', () => {
    const d = { ...withTask(), dayPromptDate: TODAY };
    const end = plan(d, new Date(2026, 11, 28, 17, 0));
    expect(end).toMatchObject({ openWindow: true, screen: 'summary' });
    expect(plan(end.data, new Date(2026, 11, 28, 17, 30)).openWindow).toBe(false);
  });

  it('finds the next workday', () => {
    expect(nextWorkday('2026-12-31', [1, 2, 3, 4, 5])).toBe('2027-01-01');
    expect(nextWorkday('2027-01-01', [1, 2, 3, 4, 5])).toBe('2027-01-04');
    expect(nextWorkday(TODAY, [])).toBe('2026-12-29');
  });
});

describe('closing the day', () => {
  function day(): AppData {
    let d = addTask(withTask(60), 'Llamada', 15, TODAY);
    d = startTask(d, d.tasks[0].id, T0);
    d = toggleDone(d, d.tasks[0].id, at(85));
    return addTask(d, 'Urgencia', 30, TODAY);
  }

  it('summarizes completion, time and accuracy', () => {
    const s = summarize(day(), TODAY, at(100));
    expect(s).toMatchObject({ done: 1, total: 3, unplanned: 1, plannedMin: 75, workedMin: 85 });
    expect(s.rows[0]).toMatchObject({ name: 'Informe', estimateMin: 60, realMin: 85, diffMin: 25 });
  });

  it('carries what is left with the remaining estimate, once', () => {
    let d = addTask(running(60), 'Otra', 30, TODAY);
    const ids = d.tasks.map((t) => t.id);
    d = carryOver(d, ids, '2026-12-29', at(40));
    expect(d.tasks.filter((t) => t.date === '2026-12-29').map((t) => t.estimateMin)).toEqual([20, 30]);
    expect(d.tasks[0]).toMatchObject({ closed: 'carried', startedAt: null });
    expect(carryOver(d, ids, '2026-12-29', at(50))).toBe(d);
  });

  it('drops without deleting and lists older pending ones', () => {
    const d = withTask();
    expect(pendingBefore(d, '2026-12-29')).toHaveLength(1);
    const dropped = dropTasks(d, [first(d).id], at(0));
    expect(dropped.tasks).toHaveLength(1);
    expect(pendingBefore(dropped, '2026-12-29')).toEqual([]);
  });
});

describe('discarding away time', () => {
  it('forgets notices that the removed time had triggered', () => {
    const d = running(60);
    const warned = { ...d, tasks: [{ ...first(d), spentMs: 0, warned: 1, awayMs: 40 * MIN }] };
    expect(first(discardAway(warned, first(d).id))).toMatchObject({ warned: 0, seen: 0, awayMs: 0 });
  });
});
