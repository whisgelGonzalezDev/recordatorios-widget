import { BellOff, X } from 'lucide-react';

export type TestState = 'asking' | 'help' | null;

export function NotificationsOff({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <div className="guide guide--alert" role="alert">
      <strong className="guide-title">
        <BellOff size={16} aria-hidden /> Los avisos están apagados
      </strong>
      <ol>
        <li>Toca <b>Activar</b>: se abre la pantalla de Windows.</li>
        <li>Enciende <b>Notificaciones</b> y, en la lista, <b>Recordatorios</b>.</li>
      </ol>
      <button type="button" className="btn btn-primary" onClick={onOpenSettings}>Activar</button>
    </div>
  );
}

interface TestProps {
  state: TestState;
  onYes: () => void;
  onNo: () => void;
  onRetry: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
}

export function TestResult({ state, onYes, onNo, onRetry, onClose, onOpenSettings }: TestProps) {
  if (state === null) return null;
  return (
    <div className="guide" role="status">
      <div className="guide-head">
        <strong className="guide-title">
          {state === 'asking' ? '¿Te llegó el aviso?' : 'Vamos a activarlo'}
        </strong>
        <button type="button" className="icon-btn" title="Cerrar" aria-label="Cerrar" onClick={onClose}>
          <X size={16} aria-hidden />
        </button>
      </div>
      {state === 'asking' ? (
        <>
          <p>Debe aparecer abajo a la derecha de la pantalla, junto al reloj.</p>
          <div className="guide-actions">
            <button type="button" className="btn btn-primary" onClick={onYes}>Sí, lo vi</button>
            <button type="button" className="btn" onClick={onNo}>No llegó</button>
          </div>
        </>
      ) : (
        <>
          <ol>
            <li>Toca <b>Abrir configuración</b>.</li>
            <li>Enciende <b>Notificaciones</b> y, en la lista, <b>Recordatorios</b>.</li>
            <li>
              Apaga <b>No molestar</b> (en Windows 10 se llama <b>Asistente de concentración</b>).
            </li>
            <li>Vuelve aquí y prueba otra vez.</li>
          </ol>
          <div className="guide-actions">
            <button type="button" className="btn btn-primary" onClick={onOpenSettings}>
              Abrir configuración
            </button>
            <button type="button" className="btn" onClick={onRetry}>Probar otra vez</button>
          </div>
        </>
      )}
    </div>
  );
}
