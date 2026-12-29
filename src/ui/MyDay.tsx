import { useEffect, useState } from 'react';
import { Check, Pause, Play, Trash2 } from 'lucide-react';
import { status, todayISO } from '../domain/dates';
import { completeStep } from '../domain/onboarding';
import {
  acknowledge, addTask, carryOver, discardAway, dropTasks, elapsedMs, extendTask, isOpen, keepAway,
  pauseTask, pendingBefore, removeTask, startTask, targetMin, toggleDone,
} from '../domain/tasks';
import type { AppData, Task } from '../domain/types';
import { ESTIMATES, formatMinutes } from './duration';

interface Props {
  data: AppData;
  onChange: (change: (d: AppData) => AppData) => void;
  onPayments: () => void;
  onSummary: () => void;
}

export function MyDay({ data, onChange, onPayments, onSummary }: Props) {
  const [name, setName] = useState('');
  const [estimate, setEstimate] = useState(30);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);

  const today = todayISO(new Date(now));
  // A task still running past midnight stays on screen so it can be paused or finished.
  const tasks = data.tasks.filter((t) => (t.date === today || t.startedAt !== null) && t.closed === null);
  const old = pendingBefore(data, today).filter((t) => t.startedAt === null);
  const due = data.items.filter((i) => ['overdue', 'today'].includes(status(i, today)));
  const planned = tasks.reduce((sum, t) => sum + t.estimateMin, 0);
  const [from, to] = [data.settings.workStart, data.settings.workEnd].map((time) => {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  });

  const act = (change: (d: AppData, at: number) => AppData) => {
    const at = Date.now();
    setNow(at);
    onChange((d) => change(d, at));
  };

  function add() {
    if (name.trim() === '') return;
    onChange((d) => completeStep(addTask(d, name, estimate, todayISO(new Date())), 'day'));
    setName('');
  }

  function prompt(task: Task) {
    if (task.awayMs > 0) {
      return (
        <div key={task.id} className="day-prompt" role="alert">
          <p>
            Estuviste <b>{formatMinutes(Math.max(1, Math.round(task.awayMs / 60_000)))}</b> fuera con{' '}
            <b>{task.name}</b> activa. ¿Lo cuento?
          </p>
          <div className="guide-actions">
            <button type="button" className="btn btn-primary" onClick={() => act((d, at) => discardAway(d, task.id, at))}>No lo cuentes</button>
            <button type="button" className="btn" onClick={() => act((d) => keepAway(d, task.id))}>Sí, estaba trabajando</button>
          </div>
        </div>
      );
    }
    if (task.startedAt === null || task.warned <= task.seen) return null;
    const over = task.warned >= 2;
    const left = Math.max(0, Math.ceil(targetMin(task) - elapsedMs(task, now) / 60_000));
    return (
      <div key={task.id} className="day-prompt" role="alert">
        <p>
          {over ? <>Se cumplió el tiempo de <b>{task.name}</b>.</> : <>Te quedan <b>{left} min</b> de <b>{task.name}</b>.</>}{' '}
          ¿Cómo vas?
        </p>
        <div className="guide-actions">
          <button type="button" className="btn btn-primary" onClick={() => act((d, at) => toggleDone(d, task.id, at))}>Ya terminé</button>
          {over ? (
            <>
              <button type="button" className="btn" onClick={() => act((d, at) => extendTask(d, task.id, 15, at))}>+15 min</button>
              <button type="button" className="btn" onClick={() => act((d, at) => extendTask(d, task.id, 30, at))}>+30 min</button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => act((d) => acknowledge(d, task.id))}>Sigo</button>
          )}
          <button type="button" className="btn" onClick={() => act((d, at) => pauseTask(d, task.id, at))}>Pausar</button>
        </div>
      </div>
    );
  }

  function row(task: Task) {
    const used = Math.floor(elapsedMs(task, now) / 60_000);
    const running = task.startedAt !== null;
    return (
      <li key={task.id} className={`row task ${task.done ? 'row--done' : ''} ${running ? 'task--running' : ''}`}>
        <button type="button" className="icon-btn task-check" aria-pressed={task.done}
          aria-label={task.done ? `Reabrir ${task.name}` : `Terminar ${task.name}`}
          title={task.done ? 'Reabrir' : 'Terminar'}
          onClick={() => act((d, at) => toggleDone(d, task.id, at))}>
          {task.done && <Check size={16} aria-hidden />}
        </button>
        <span className="row-text">
          <span className="row-name">{task.name}</span>
          <span className={`row-due ${used > targetMin(task) ? 'row-due--overdue' : ''}`}>
            {used > 0 || running ? `${formatMinutes(used)} de ` : ''}{formatMinutes(targetMin(task))}
            {task.planned ? '' : ' · no planificada'}
          </span>
        </span>
        {!task.done && (
          <button type="button" className={`icon-btn ${running ? 'icon-btn--primary' : ''}`}
            aria-label={running ? `Pausar ${task.name}` : `Iniciar ${task.name}`}
            title={running ? 'Pausar' : 'Iniciar'}
            onClick={() => act((d, at) => (running ? pauseTask(d, task.id, at) : startTask(d, task.id, at)))}>
            {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
          </button>
        )}
        <button type="button" className="icon-btn" aria-label={`Borrar ${task.name}`} title="Borrar"
          onClick={() => act((d) => removeTask(d, task.id))}>
          <Trash2 size={16} aria-hidden />
        </button>
      </li>
    );
  }

  return (
    <div className="my-day">
      <p className="day-total">
        {new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}
        {tasks.length > 0 && to > from && (
          <span> · planificado {formatMinutes(planned)} de {formatMinutes(to - from)}</span>
        )}
      </p>

      {data.tasks.filter((t) => t.awayMs > 0 || (t.startedAt !== null && isOpen(t))).map(prompt)}

      {old.length > 0 && (
        <div className="day-prompt">
          <p>Quedaron {old.length} {old.length === 1 ? 'tarea' : 'tareas'} de días anteriores.</p>
          <div className="guide-actions">
            <button type="button" className="btn btn-primary"
              onClick={() => act((d, at) => carryOver(d, old.map((t) => t.id), today, at))}>Pasar a hoy</button>
            <button type="button" className="btn"
              onClick={() => act((d, at) => dropTasks(d, old.map((t) => t.id), at))}>Descartar</button>
          </div>
        </div>
      )}

      <form className="task-form" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={name} maxLength={80} placeholder="¿Qué vas a hacer?" aria-label="Nueva tarea"
          onChange={(e) => setName(e.currentTarget.value)} />
        <div className="chips" role="group" aria-label="Tiempo estimado">
          {ESTIMATES.map((minutes) => (
            <button key={minutes} type="button" aria-pressed={estimate === minutes}
              className={`chip-btn ${estimate === minutes ? 'chip-btn--on' : ''}`}
              onClick={() => setEstimate(minutes)}>
              {formatMinutes(minutes)}
            </button>
          ))}
          <button type="submit" className="btn btn-sm btn-primary" disabled={name.trim() === ''}>Agregar</button>
        </div>
      </form>

      {tasks.length === 0 ? (
        <p className="settings-help">Anota lo que vas a hacer hoy y cuánto crees que tomará.</p>
      ) : (
        <ul className="rows">{tasks.map(row)}</ul>
      )}

      {due.length > 0 && (
        <button type="button" className="hidden-warning" onClick={onPayments}>
          Por pagar hoy: {due.map((i) => i.name).join(', ')}
        </button>
      )}

      {tasks.length > 0 && (
        <button type="button" className="btn btn-wide" onClick={onSummary}>Ver resumen del día</button>
      )}
    </div>
  );
}
