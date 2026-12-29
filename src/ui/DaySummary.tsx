import { todayISO } from '../domain/dates';
import { carryOver, dropTasks, isOpen, nextWorkday, summarize } from '../domain/tasks';
import type { AppData } from '../domain/types';
import { formatMinutes } from './duration';

interface Props {
  data: AppData;
  onChange: (change: (d: AppData) => AppData) => void;
  onBack: () => void;
}

const difference = (minutes: number) =>
  minutes === 0 ? 'justo' : `${minutes > 0 ? '+' : '-'}${formatMinutes(Math.abs(minutes))}`;

export function DaySummary({ data, onChange, onBack }: Props) {
  const now = Date.now();
  const today = todayISO(new Date(now));
  const summary = summarize(data, today, now);
  const pending = data.tasks.filter((t) => t.date === today && isOpen(t)).map((t) => t.id);

  return (
    <div className="my-day">
      <div className="total-card">
        <span className="total-label">Tu día</span>
        <span className="total-value">
          {summary.done} de {summary.total} {summary.total === 1 ? 'tarea' : 'tareas'}
        </span>
        <span className="total-meta">
          Trabajado {formatMinutes(summary.workedMin)} (planificado {formatMinutes(summary.plannedMin)})
          {summary.unplanned > 0 && ` · ${summary.unplanned} no ${summary.unplanned === 1 ? 'planificada' : 'planificadas'}`}
        </span>
      </div>

      {summary.rows.length > 0 && (
        <table className="summary-table">
          <thead>
            <tr><th>Tarea</th><th>Estimado</th><th>Real</th><th>Diferencia</th></tr>
          </thead>
          <tbody>
            {summary.rows.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.name}
                  {!row.done && <small> (sin terminar)</small>}
                </td>
                <td>{formatMinutes(row.estimateMin)}</td>
                <td>{formatMinutes(row.realMin)}</td>
                {/* A difference only says something about the estimate once the task is finished. */}
                <td>{row.done ? difference(row.diffMin) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pending.length > 0 && (
        <div className="day-prompt">
          <p>Pendientes: {pending.length}</p>
          <div className="guide-actions">
            <button type="button" className="btn btn-primary"
              onClick={() => onChange((d) => carryOver(d, pending, nextWorkday(today, d.settings.workDays), Date.now()))}>
              Pasar al siguiente día
            </button>
            <button type="button" className="btn" onClick={() => onChange((d) => dropTasks(d, pending, Date.now()))}>
              Descartar
            </button>
          </div>
        </div>
      )}

      <button type="button" className="btn btn-wide" onClick={onBack}>Volver a Mi día</button>
    </div>
  );
}
