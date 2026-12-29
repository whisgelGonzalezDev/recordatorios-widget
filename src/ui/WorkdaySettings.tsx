import { useState } from 'react';
import type { Settings } from '../domain/types';

const DAYS = [
  { value: 1, label: 'Lu' }, { value: 2, label: 'Ma' }, { value: 3, label: 'Mi' },
  { value: 4, label: 'Ju' }, { value: 5, label: 'Vi' }, { value: 6, label: 'Sá' },
  { value: 0, label: 'Do' },
];

interface Props {
  settings: Settings;
  set: (change: Partial<Settings>) => void;
}

export function WorkdaySettings({ settings, set }: Props) {
  const [start, setStart] = useState(settings.workStart);
  const [end, setEnd] = useState(settings.workEnd);
  const [idle, setIdle] = useState(String(settings.idleMinutes));

  const [invalid, setInvalid] = useState(false);

  /** Shifts that cross midnight are not supported, so the end has to come after the start. */
  function commitHours() {
    const bad = start === '' || end === '' || end <= start;
    setInvalid(bad);
    if (bad) {
      setStart(settings.workStart);
      setEnd(settings.workEnd);
    } else set({ workStart: start, workEnd: end });
  }

  function commitIdle() {
    const next = Number(idle);
    if (!Number.isInteger(next) || next < 2 || next > 120) setIdle(String(settings.idleMinutes));
    else set({ idleMinutes: next });
  }

  return (
    <section className="settings-section">
      <h2 className="group-title">Mi día</h2>
      <label className="settings-checkbox">
        <input type="checkbox" checked={settings.dayPlanner}
          onChange={(e) => set({ dayPlanner: e.currentTarget.checked })} />
        <span>Abrir al empezar y al terminar la jornada</span>
      </label>
      <label className="settings-line">
        <span>Empiezo a las</span>
        <input type="time" value={start} onChange={(e) => setStart(e.currentTarget.value)}
          onBlur={commitHours} />
      </label>
      <label className="settings-line">
        <span>Termino a las</span>
        <input type="time" value={end} onChange={(e) => setEnd(e.currentTarget.value)}
          onBlur={commitHours} />
      </label>
      {invalid && <p className="settings-help" role="alert">La hora de fin debe ser posterior a la de inicio.</p>}
      <div className="chips" role="group" aria-label="Días laborables">
        {DAYS.map((day) => {
          const on = settings.workDays.includes(day.value);
          return (
            <button key={day.value} type="button" aria-pressed={on}
              className={`chip-btn ${on ? 'chip-btn--on' : ''}`}
              onClick={() =>
                set({ workDays: on ? settings.workDays.filter((d) => d !== day.value) : [...settings.workDays, day.value] })
              }>
              {day.label}
            </button>
          );
        })}
      </div>
      <label className="settings-line">
        <span>Preguntar tras (min sin usar la PC)</span>
        <input type="number" min={2} max={120} value={idle}
          onChange={(e) => setIdle(e.currentTarget.value)} onBlur={commitIdle} />
      </label>
    </section>
  );
}
