import { describe, expect, it } from 'vitest';
import source from './script.js?raw';
import { status } from '../domain/dates';
import type { Item } from '../domain/types';

const HOUR = 60 * 60 * 1000;

interface FakeFile {
  name: string;
  updated: number;
  content: string;
}

function load(files: FakeFile[] = [], clock = { now: Date.parse('2026-12-22T12:00:00Z') }) {
  const sent: { to: string; subject: string; body: string }[] = [];
  const props = new Map<string, string>();
  const triggers: string[] = [];
  const searches: string[] = [];
  const failing = new Set<string>();
  const limits = { property: Number.POSITIVE_INFINITY };
  // Only read methods exist on the Drive doubles, so any write attempt would throw.
  const services = {
    DriveApp: {
      searchFiles: (query: string) => {
        searches.push(query);
        let i = 0;
        return {
          hasNext: () => i < files.length,
          next: () => {
            const file = files[i++];
            return {
              getName: () => file.name,
              getLastUpdated: () => new Date(file.updated),
              getBlob: () => ({ getDataAsString: () => file.content }),
            };
          },
        };
      },
    },
    MailApp: {
      sendEmail: (to: string, subject: string, body: string) => {
        if (failing.has(to)) throw new Error('Dirección rechazada');
        sent.push({ to, subject, body });
      },
    },
    PropertiesService: {
      getUserProperties: () => ({
        getProperty: (k: string) => props.get(k) ?? null,
        setProperty: (k: string, v: string) => {
          if (v.length > limits.property) throw new Error('Propiedad demasiado grande');
          props.set(k, v);
        },
        deleteProperty: (k: string) => props.delete(k),
        getKeys: () => [...props.keys()],
      }),
    },
    ScriptApp: {
      getProjectTriggers: () => triggers.map((name) => ({ getHandlerFunction: () => name, name })),
      deleteTrigger: (t: { name: string }) => triggers.splice(triggers.indexOf(t.name), 1),
      newTrigger: (name: string) => ({
        timeBased: () => ({ everyHours: () => ({ create: () => triggers.push(name) }) }),
      }),
    },
    Session: {
      getScriptTimeZone: () => 'America/Caracas',
      getEffectiveUser: () => ({ getEmail: () => 'yo@example.com' }),
    },
    Utilities: {
      // Caracas is UTC-4 all year.
      formatDate: (date: Date, _zone: string, format: string) => {
        const iso = new Date(date.getTime() - 4 * HOUR).toISOString();
        if (format === 'yyyy-MM-dd') return iso.slice(0, 10);
        if (format === 'H') return String(Number(iso.slice(11, 13)));
        return String(Number(iso.slice(14, 16)));
      },
    },
  };
  const FakeDate = class extends Date {
    constructor(value?: number | string) {
      super(value ?? clock.now);
    }
    static now() {
      return clock.now;
    }
  };
  const api = new Function(
    ...Object.keys(services),
    'Date',
    `${source}\nreturn { pickLatest, dueItems, buildMail, decide, activar, revisar };`,
  )(...Object.values(services), FakeDate);
  return { api, sent, props, triggers, searches, clock, failing, limits };
}

const item = (id: string, dueDate: string, extra: Partial<Item> = {}): Item => ({
  id, name: id, category: 'Pago', dueDate, anchorDay: 1, repeat: 'none', leadDays: 3,
  notes: '', completed: false, pendingAnnounce: false, ...extra,
});

const data = (items: Item[], settings: object = {}) => ({
  items,
  settings: { defaultCurrency: 'USD', dailyTime: '09:00', emailAlerts: true, ...settings },
});

const copy = (value: object, name = 'recordatorios-2026-12-22.json', updated = 1): FakeFile => ({
  name, updated, content: JSON.stringify(value),
});

const today = '2026-12-22';

describe('what goes in the mail', () => {
  it('uses the same rule as the app', () => {
    const items = [
      item('vencido', '2026-12-01'),
      item('hoy', today),
      item('pronto', '2026-12-25'),
      item('lejos', '2026-12-26'),
      item('pagado', today, { completed: true }),
    ];
    const expected = items.filter((i) => ['overdue', 'today', 'alert'].includes(status(i, today)));
    expect(load().api.dueItems(data(items), today).map((i: Item) => i.id)).toEqual(expected.map((i) => i.id));
  });

  it('builds a subject and an ordered body', () => {
    const mail = load().api.buildMail(
      [item('Luz', '2026-12-24', { amount: 20 }), item('Banco', '2026-12-20')],
      today,
      today,
    );
    expect(mail.subject).toBe('Recordatorios: 2 por atender');
    expect(mail.body.indexOf('Banco')).toBeLessThan(mail.body.indexOf('Luz'));
    expect(mail.body).toContain('venció hace 2 días');
    expect(mail.body).toContain('vence en 2 días');
    expect(mail.body).toContain('20');
    expect(mail.body).toContain('22/12/2026');
  });

  it('picks the newest copy and ignores other files', () => {
    const picked = load().api.pickLatest([
      { name: 'recordatorios-2026-12-20.json', updated: 9 },
      { name: 'recordatorios-2026-12-21.json', updated: 1 },
      { name: 'recordatorios-2026-12-21.json', updated: 5 },
      { name: 'mi-copia-recordatorios-2026-12-30.json', updated: 99 },
      { name: 'anterior-1-recordatorios-2026-12-30.json', updated: 99 },
    ]);
    expect(picked).toEqual({ name: 'recordatorios-2026-12-21.json', updated: 5 });
  });

  it('decides by switch, hour, previous mail and pending items', () => {
    const { decide } = load().api;
    const due = data([item('a', today)]);
    const at = (minutes: number) => ({ today, minutes });
    expect(decide(data([item('a', today)], { emailAlerts: false }), at(600), null)).toBe('off');
    expect(decide(due, at(539), null)).toBe('wait');
    expect(decide(due, at(540), null)).toBe('send');
    expect(decide(due, at(600), today)).toBe('wait');
    expect(decide(data([]), at(600), null)).toBe('nothing');
  });
});

describe('hourly run', () => {
  it('sends once a day to the own address and only searches own files', () => {
    const run = load([copy(data([item('Luz', today)]))]);
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    expect(run.sent).toHaveLength(1);
    expect(run.sent[0].to).toBe('yo@example.com');
    expect(run.sent[0].body).toContain('Datos de tu copia del 22/12/2026.');
    expect(run.searches[0]).toContain("'me' in owners");
    expect(run.searches[0]).toContain('trashed = false');
  });

  it('uses the day of the script time zone', () => {
    // 02:00 UTC is still the 22nd in Caracas, after the daily hour.
    const run = load([copy(data([item('Luz', today)]))], { now: Date.parse('2026-12-23T02:00:00Z') });
    run.api.revisar();
    expect(run.sent[0].body).toContain('vence hoy');
  });

  it('reports an unreadable copy only after a day, once a day', () => {
    const run = load([{ name: 'recordatorios-2026-12-22.json', updated: 1, content: '{"items":[' }]);
    run.api.revisar();
    run.clock.now += 23 * HOUR;
    run.api.revisar();
    expect(run.sent).toHaveLength(0);
    run.clock.now += 2 * HOUR;
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    expect(run.sent).toHaveLength(1);
    expect(run.sent[0].subject).toContain('no pude leer');
  });
});

describe('activation', () => {
  it('creates a single hourly trigger and sends a test mail', () => {
    const run = load([copy(data([item('Luz', today)]))]);
    run.api.activar();
    run.api.activar();
    expect(run.triggers).toEqual(['revisar']);
    expect(run.sent).toHaveLength(2);
    expect(run.sent[0].subject).toContain('prueba');
  });

  it('fails with the reason when there is no copy', () => {
    const run = load([]);
    expect(() => run.api.activar()).toThrow(/copia/);
    expect(run.sent).toHaveLength(0);
    expect(run.triggers).toEqual([]);
  });
});

describe('review findings', () => {
  it('still sends when the daily time is close to midnight', () => {
    const { decide } = load().api;
    const late = data([item('a', today)], { dailyTime: '23:30' });
    expect(decide(late, { today, minutes: 23 * 60 }, null)).toBe('send');
  });

  it('ignores a copy dated after tomorrow', () => {
    const run = load([
      copy(data([item('bueno', today)])),
      copy(data([item('futuro', today)]), 'recordatorios-2027-05-01.json'),
    ], { now: Date.parse('2026-12-22T14:00:00Z') });
    run.api.revisar();
    expect(run.sent[0].body).toContain('bueno');
  });

  it('stays silent about a missing copy once the switch was off', () => {
    const files = [copy(data([], { emailAlerts: false }))];
    const run = load(files);
    run.api.revisar();
    files.length = 0;
    run.api.revisar();
    run.clock.now += 25 * HOUR;
    run.api.revisar();
    expect(run.sent).toHaveLength(0);
  });

  it('counts a failure notice as the mail of the day', () => {
    const files: FakeFile[] = [];
    const run = load(files);
    run.api.revisar();
    run.clock.now += 25 * HOUR;
    run.api.revisar();
    files.push(copy(data([item('Luz', today)]), 'recordatorios-2026-12-23.json'));
    run.clock.now += HOUR;
    run.api.revisar();
    expect(run.sent).toHaveLength(1);
  });

  it('shows the time zone in the test mail', () => {
    const run = load([copy(data([]))]);
    run.api.activar();
    expect(run.sent[0].body).toContain('America/Caracas');
  });
});

const ana = { id: 'a', name: 'Ana', email: 'ana@example.com' };
const beto = { id: 'b', name: 'Beto', email: 'beto@example.com' };

const shared = (items: Item[], people: object[] = [ana, beto], settings: object = {}) => ({
  ...data(items, settings),
  people,
});

describe('other people', () => {
  const noon = { now: Date.parse('2026-12-22T16:00:00Z') };
  const start = (value: object) => {
    const files = [copy(value)];
    const run = load(files, { ...noon });
    const to = (email: string) => run.sent.filter((m) => m.to === email);
    const nextDay = (date: string, next: object = value) => {
      run.clock.now = Date.parse(`${date}T16:00:00Z`);
      files[0] = copy(next, `recordatorios-${date}.json`);
      run.api.revisar();
    };
    return { run, files, to, nextDay };
  };

  it('gets only their own reminders, without notes', () => {
    const { run, to } = start(shared([
      item('Nube', '2026-12-24', { notify: ['a'], notes: 'tarjeta azul', amount: 3, currency: 'USD' }),
      item('Juegos', '2026-12-24', { notify: ['b'] }),
      item('Luz', '2026-12-24'),
    ]));
    run.api.revisar();
    const [mail] = to(ana.email);
    expect(mail.subject).toBe('Recordatorio: Nube vence el 24/12');
    expect(mail.body).toContain('Hola Ana,');
    expect(mail.body).toContain('3 USD');
    for (const hidden of ['tarjeta azul', 'Juegos', 'Luz']) expect(mail.body).not.toContain(hidden);
    expect(to(beto.email)).toHaveLength(1);
  });

  it('is told when the term starts and again on the due day only', () => {
    const value = shared([item('Nube', '2026-12-24', { notify: ['a'] })]);
    const { run, to, nextDay } = start(value);
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    nextDay('2026-12-23');
    expect(to(ana.email)).toHaveLength(1);
    nextDay('2026-12-24');
    expect(to(ana.email)).toHaveLength(2);
    expect(to(ana.email)[1].subject).toBe('Recordatorio: Nube vence hoy');
    nextDay('2026-12-25');
    expect(to(ana.email)).toHaveLength(2);
  });

  it('is not told about paid or overdue ones', () => {
    const { run, to } = start(shared([
      item('pagado', '2026-12-24', { notify: ['a'], completed: true }),
      item('vencido', '2026-12-20', { notify: ['a'] }),
    ]));
    run.api.revisar();
    expect(to(ana.email)).toHaveLength(0);
  });

  it('is told again when the date moves to the next period', () => {
    const { run, to, nextDay } = start(shared([item('Nube', '2026-12-23', { notify: ['a'] })]));
    run.api.revisar();
    nextDay('2027-01-21', shared([item('Nube', '2027-01-23', { notify: ['a'] })]));
    expect(to(ana.email)).toHaveLength(2);
  });

  it('gets something due today even when marked after the daily mail', () => {
    const first = item('Nube', '2026-12-24', { notify: ['a'] });
    const { run, files, to } = start(shared([first]));
    run.api.revisar();
    files[0] = copy(shared([first, item('Juegos', '2026-12-22', { notify: ['a'] })]));
    run.clock.now += HOUR;
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    expect(to(ana.email)).toHaveLength(2);
    expect(to(ana.email)[1].body).toContain('Juegos');
  });

  it('skips unusable addresses and survives a failing one', () => {
    const items = [item('Nube', '2026-12-24', { notify: ['x', 'a', 'b', 'gone'] })];
    const { run, to } = start(shared(items, [
      { id: 'x', name: 'Varios', email: 'uno@example.com,dos@example.com' }, ana, beto,
    ]));
    run.failing.add(ana.email);
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    expect(to(beto.email)).toHaveLength(1);
    expect(run.sent.filter((m) => m.to.includes('uno@'))).toHaveLength(0);
    const reports = to('yo@example.com').filter((m) => m.subject.includes('no pude avisar'));
    expect(reports).toHaveLength(1);
    expect(reports[0].body).toContain('Ana');
  });

  it('gets nothing while the switch is off', () => {
    const { run } = start(shared([item('Nube', '2026-12-24', { notify: ['a'] })], [ana], { emailAlerts: false }));
    run.api.revisar();
    expect(run.sent).toHaveLength(0);
  });

  it('forgets a removed person once the dates have passed', () => {
    const { run, nextDay } = start(shared([item('Nube', '2026-12-24', { notify: ['a'] })]));
    run.api.revisar();
    nextDay('2026-12-25', shared([], []));
    expect([...run.props.keys()].filter((k) => k.startsWith('p:'))).toEqual([]);
  });

  it('writes again to a corrected address', () => {
    const value = shared([item('Nube', '2026-12-22', { notify: ['a'] })]);
    const { run, files, to } = start(value);
    run.api.revisar();
    files[0] = copy(shared(value.items, [{ ...ana, email: 'ana.bien@example.com' }]));
    run.clock.now += HOUR;
    run.api.revisar();
    expect(to('ana.bien@example.com')).toHaveLength(1);
  });

  it('retries a due-today mail that failed and reports it once a day', () => {
    const { run, to } = start(shared([item('Nube', '2026-12-22', { notify: ['a'] })]));
    run.failing.add(ana.email);
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    run.failing.clear();
    run.clock.now += HOUR;
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    expect(to(ana.email)).toHaveLength(1);
    expect(to('yo@example.com').filter((m) => m.subject.includes('no pude avisar'))).toHaveLength(1);
  });

  it('does not repeat after paying and undoing, or unmarking and marking', () => {
    const marked = item('Nube', '2026-12-22', { notify: ['a'] });
    const { run, files, to } = start(shared([marked]));
    run.api.revisar();
    for (const between of [{ ...marked, completed: true }, { ...marked, notify: [] }]) {
      for (const state of [between, marked]) {
        files[0] = copy(shared([state]));
        run.clock.now += HOUR;
        run.api.revisar();
      }
    }
    expect(to(ana.email)).toHaveLength(1);
  });

  it('sends nothing it cannot record, so it cannot repeat every hour', () => {
    const { run, to } = start(shared([item('Nube', '2026-12-24', { notify: ['a'] })]));
    run.limits.property = 40;
    run.api.revisar();
    run.clock.now += HOUR;
    run.api.revisar();
    expect(to(ana.email)).toHaveLength(0);
    expect(to('yo@example.com').filter((m) => m.subject.includes('no pude avisar'))).toHaveLength(1);
  });

  it('is still told when the mail to the owner fails', () => {
    const { run, to } = start(shared([item('Nube', '2026-12-24', { notify: ['a'] })]));
    run.failing.add('yo@example.com');
    expect(() => run.api.revisar()).toThrow();
    expect(to(ana.email)).toHaveLength(1);
  });

  it('is counted in the test mail', () => {
    const { run } = start(shared([]));
    run.api.activar();
    expect(run.sent[0].body).toContain('Puede avisar a 2 personas.');
    expect(run.sent).toHaveLength(1);
  });
});

describe('activation with marked people', () => {
  const value = (settings: object = {}) =>
    shared([item('Nube', '2026-12-24', { notify: ['a'] })], [ana, beto], settings);
  // 08:00 in Caracas, before the daily hour.
  const early = () => load([copy(value())]);

  it('tells them right away, once', () => {
    const run = early();
    run.api.activar();
    run.api.activar();
    run.clock.now += 4 * HOUR;
    run.api.revisar();
    expect(run.sent.filter((m) => m.to === ana.email)).toHaveLength(1);
    expect(run.sent.filter((m) => m.to === beto.email)).toHaveLength(0);
    const tests = run.sent.filter((m) => m.subject.includes('prueba'));
    expect(tests[0].body).toContain('Acabo de avisar a 1 persona.');
    expect(tests[1].body).not.toContain('Acabo de avisar');
  });

  it('tells nobody while the switch is off', () => {
    const run = load([copy(value({ emailAlerts: false }))]);
    run.api.activar();
    expect(run.sent.map((m) => m.to)).toEqual(['yo@example.com']);
  });
});
