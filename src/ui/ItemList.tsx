import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { daysBetween, status } from '../domain/dates';
import type { Item, Repeat } from '../domain/types';

const PAY_COOLDOWN_MS = 700;

interface ItemListProps {
  items: Item[];
  today: string;
  defaultCurrency: string;
  onPay: (id: string) => void;
  onEdit: (item: Item) => void;
  onDelete: (id: string) => void;
}

const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'No',
  weekly: 'Semanal',
  monthly: 'Mensual',
  yearly: 'Anual',
};

function formatDisplayDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

function formatDueText(item: Item, today: string): string {
  const displayDate = formatDisplayDate(item.dueDate);
  if (item.completed) {
    return displayDate;
  }

  const remaining = daysBetween(today, item.dueDate);
  if (remaining < 0) {
    const overdueLabel =
      remaining === -1
        ? 'Venció ayer'
        : `Venció hace ${Math.abs(remaining)} días`;
    return `${overdueLabel} · ${displayDate}`;
  }
  if (remaining === 0) {
    return `Vence hoy · ${displayDate}`;
  }
  if (remaining === 1) {
    return `Vence mañana · ${displayDate}`;
  }
  return `En ${remaining} días · ${displayDate}`;
}

function formatAmount(item: Item, defaultCurrency: string): string | null {
  if (item.amount === undefined || !Number.isFinite(item.amount)) {
    return null;
  }
  const currency = item.currency || defaultCurrency;
  const formatted = new Intl.NumberFormat('es', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(item.amount);
  return `${formatted} ${currency}`;
}

export function ItemList({
  items,
  today,
  defaultCurrency,
  onPay,
  onEdit,
  onDelete,
}: ItemListProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const payLockedUntilRef = useRef(0);

  function handlePayClick(event: MouseEvent<HTMLButtonElement>, id: string) {
    if (event.detail > 1) return;
    const now = Date.now();
    if (now < payLockedUntilRef.current) return;
    payLockedUntilRef.current = now + PAY_COOLDOWN_MS;
    onPay(id);
  }

  const activeItems = items
    .filter((item) => !item.completed)
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name, 'es'),
    );

  const completedItems = items
    .filter((item) => item.completed)
    .sort(
      (a, b) =>
        b.dueDate.localeCompare(a.dueDate) || a.name.localeCompare(b.name, 'es'),
    );

  function renderItem(item: Item) {
    const itemStatus = status(item, today);
    const amountText = formatAmount(item, defaultCurrency);
    const dueText = formatDueText(item, today);
    const isConfirming = confirmDeleteId === item.id;

    return (
      <li key={item.id} className={`item-card item-card--${itemStatus}`}>
        <div className="item-head">
          <span className="item-name">{item.name}</span>
          {amountText !== null && (
            <span className="item-amount">{amountText}</span>
          )}
        </div>

        <div className="item-meta">
          <span className="chip">{item.category}</span>
          {item.repeat !== 'none' && (
            <span className="chip chip-muted">{REPEAT_LABELS[item.repeat]}</span>
          )}
          <span className={`item-due item-due--${itemStatus}`}>{dueText}</span>
        </div>

        {item.notes.trim() !== '' && <p className="item-notes">{item.notes}</p>}

        {isConfirming ? (
          <div className="confirm-bar" role="alert">
            <span>¿Eliminar este recordatorio?</span>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setConfirmDeleteId(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  setConfirmDeleteId(null);
                  onDelete(item.id);
                }}
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        ) : (
          <div className="item-actions">
            {!item.completed && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={(event) => handlePayClick(event, item.id)}
              >
                Pagado
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onEdit(item)}
            >
              Editar
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-ghost-danger"
              onClick={() => setConfirmDeleteId(item.id)}
            >
              Eliminar
            </button>
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="list-container">
      {activeItems.length === 0 ? (
        <p className="empty-state">No hay recordatorios pendientes.</p>
      ) : (
        <ul className="item-list">{activeItems.map(renderItem)}</ul>
      )}

      {completedItems.length > 0 && (
        <details className="completed-section">
          <summary>Completados ({completedItems.length})</summary>
          <ul className="item-list">{completedItems.map(renderItem)}</ul>
        </details>
      )}
    </div>
  );
}
