import { CircleCheck, Circle } from 'lucide-react';
import type { Step, StepId } from '../domain/releases';

interface Props {
  steps: (Step & { done: boolean })[];
  folded: boolean;
  onOpen: (id: StepId) => void;
  onDismiss: () => void;
}

export function Checklist({ steps, folded, onOpen, onDismiss }: Props) {
  const done = steps.filter((s) => s.done).length;
  const body = (
    <>
      <div className="progress"><div style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ul className="rows">
        {steps.map((step) => (
          <li key={step.id} className={`row ${step.done ? 'row--done' : ''}`}>
            <button type="button" className="row-main" onClick={() => onOpen(step.id)}>
              {step.done
                ? <CircleCheck size={20} className="step-icon" aria-label="Hecho" />
                : <Circle size={20} className="step-icon" aria-label="Pendiente" />}
              <span className="row-text">
                <span className="row-name">{step.title}</span>
                <span className="row-due">{step.hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-sm btn-ghost" onClick={onDismiss}>Ocultar estos pasos</button>
    </>
  );

  if (folded) {
    return (
      <details className="checklist checklist--folded">
        <summary>Primeros pasos ({done} de {steps.length})</summary>
        {body}
      </details>
    );
  }
  return (
    <div className="checklist">
      <h2 className="hero-title">Primeros pasos</h2>
      <p className="hero-sub">{done} de {steps.length} listos</p>
      {body}
    </div>
  );
}
