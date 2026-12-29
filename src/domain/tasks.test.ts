import { describe, expect, it } from 'vitest';
import { emptyData } from './items';
import {
  addTask, carryOver, discardAway, dropTasks, elapsedMs, extendTask, keepAway, nextWorkday,
  pauseTask, planWorkday, removeTask, startTask, summarize, tickRunning, toggleDone,
  acknowledge, pendingBefore, targetMin,
} from './tasks';
import type { AppData } from './types';

const MIN = 60_000;
// Monday 2026-12-28 09:00 local time.
const T0 = new Date(2026, 11, 28, 9, 0).getTime();
const TODAY = '2026-12-28';

const at = (minutes: number) => T0 + minutes * MIN;
/** The person was at the PC up to that minute. */
const seenUntil = (d: AppData, minute: number): AppData => ({
  ...d,
  tasks: d.tasks.map((t) => (t.startedAt === null ? t : { ...t, seenAt: T0 + minute * MIN })),
});
/** A person who already went through the welcome slides. */
const known = (): AppData => {
  const data = emptyData();
  return { ...data, onboarding: { ...data.onboarding, seenRelease: '0.6.0' } };
};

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
    expect(elapsedMs(first(discardAway(d, id, at(65))), at(65))).toBe(5 * MIN);
    expect(elapsedMs(first(keepAway(d, id)), at(65))).toBe(65 * MIN);
  });

  it('can still discard after pausing', () => {
    let d = active(steady(running(), 5), 65);
    d = pauseTask(d, first(d).id, at(66));
    expect(first(discardAway(d, first(d).id, at(66))).spentMs).toBe(6 * MIN);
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
    d = extendTask(d, first(d).id, 15, at(60));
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

  it('holds time notices while there is unresolved away time', () => {
    const back = plan(steady(running(60), 5).d, 70);
    expect(plan(back.data, 71).message).toBeNull();
  });
});

describe('workday', () => {
  const plan = (d: AppData, date: Date) => planWorkday(d, date, 0);

  it('opens once per workday inside working hours', () => {
    const early = plan(known(), new Date(2026, 11, 28, 7, 59));
    expect(early.openWindow).toBe(false);
    const start = plan(known(), new Date(2026, 11, 28, 8, 0));
    expect(start).toMatchObject({ openWindow: true, screen: 'day' });
    expect(plan(start.data, new Date(2026, 11, 28, 10, 0)).openWindow).toBe(false);
  });

  it('skips rest days, late starts and when turned off', () => {
    expect(plan(known(), new Date(2026, 11, 27, 9, 0)).openWindow).toBe(false);
    expect(plan(known(), new Date(2026, 11, 28, 18, 0)).openWindow).toBe(false);
    const off = known();
    off.settings.dayPlanner = false;
    expect(plan(off, new Date(2026, 11, 28, 9, 0)).openWindow).toBe(false);
  });

  it('offers the summary once at the end of a day with tasks', () => {
    const d = { ...withTask(60, known()), dayPromptDate: TODAY };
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
    d = toggleDone(seenUntil(d, 85), d.tasks[0].id, at(85));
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
    d = carryOver(seenUntil(d, 40), ids, '2026-12-29', at(40));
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
    expect(first(discardAway(warned, first(d).id, at(46)))).toMatchObject({ warned: 0, seen: 0, awayMs: 0 });
  });
});

describe('review fixes', () => {
  const quiet = (d: AppData) => ({ ...d, settings: { ...d.settings, dayPlanner: false } });
  const run = (d: AppData, from: number, to: number, idleFrom = Infinity) => {
    const messages: string[] = [];
    let open = 0;
    for (let m = from; m <= to; m++) {
      const result = planWorkday(d, new Date(at(m)), Math.max(0, m - idleFrom) * MIN);
      d = result.data;
      if (result.message) messages.push(result.message.title);
      if (result.openWindow) open++;
    }
    return { d, messages, open };
  };

  it('asks on return, opening the window once', () => {
    let d = run(quiet(running(60)), 1, 5).d;
    d = run(d, 6, 25, 5).d;
    const back = run(d, 26, 40);
    expect(back.messages).toEqual(['¿Cuento ese tiempo?']);
    expect(back.open).toBe(1);
  });

  it('does not count an absence when acting before the next check', () => {
    let d = run(quiet(running(60)), 1, 5).d;
    d = run(d, 6, 40, 5).d;
    expect(first(pauseTask(d, first(d).id, at(41)))).toMatchObject({ spentMs: 41 * MIN, awayMs: 36 * MIN });
    const gap = run(quiet(running(60)), 1, 5).d;
    expect(first(toggleDone(gap, first(gap).id, at(65))).awayMs).toBe(60 * MIN);
  });

  it('gives the added minutes counting from now', () => {
    const d = extendTask(running(60), first(running(60)).id, 15, at(80));
    expect(d.tasks[0].extraMin).toBe(0);
    let late = running(60);
    late = extendTask(late, first(late).id, 15, at(80));
    expect(targetMin(first(late))).toBe(95);
  });

  it('carries the estimate without the unanswered absence', () => {
    let d = run(quiet(running(120)), 1, 10).d;
    d = carryOver(d, [first(d).id], '2026-12-29', at(900));
    expect(d.tasks[1].estimateMin).toBe(110);
    expect(summarize(d, TODAY, at(900)).workedMin).toBe(10);
  });

  it('does not repeat a warning after discarding time, and states what is left', () => {
    let d = run(quiet(running(60)), 1, 50).d;
    d = run(d, 51, 70, 50).d;
    d = run(d, 71, 71).d;
    d = discardAway(d, first(d).id, at(71));
    expect(first(d).warned).toBe(1);
    expect(run(d, 72, 75).messages).toEqual([]);
  });

  it('does not jump to the summary for a task added after hours', () => {
    let d: AppData = { ...known(), dayPromptDate: TODAY };
    d = planWorkday(d, new Date(2026, 11, 28, 18, 0), 0).data;
    d = addTask(d, 'Tarde', 30, TODAY);
    expect(planWorkday(d, new Date(2026, 11, 28, 18, 1), 0).openWindow).toBe(false);
  });

  it('leaves the welcome of a new install alone', () => {
    const result = planWorkday(emptyData(), new Date(2026, 11, 28, 9, 0), 0);
    expect(result.openWindow).toBe(false);
    expect(result.data.dayPromptDate).toBe(TODAY);
  });
});
