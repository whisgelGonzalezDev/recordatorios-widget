import { useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { Check, TriangleAlert } from 'lucide-react';
import { findCategory } from '../domain/categories';
import { status } from '../domain/dates';
import { groupItems, hiddenOverdue, totals } from '../domain/home';
import type { AppData, Item } from '../domain/types';
import { CategoryBadge } from './CategoryBadge';
import { formatDueText, formatMoney } from './format';

const PAY_COOLDOWN_MS = 700;

interface HomeProps {
  data: AppData;
  today: string;
  onPay: (id: string) => void;
  onEdit: (item: Item) => void;
  footer?: ReactNode;
  filter: string | null;
  onFilter: (name: string | null) => void;
}

export function Home({ data, today, onPay, onEdit, footer, filter, onFilter: setFilter }: HomeProps) {
  const payLockedUntilRef = useRef(0);
  const { items, categories, settings } = data;

  const used = categories.filter((c) => items.some((i) => i.category === c.name));
  // A renamed or deleted category must not leave the list filtered by a name that no longer exists.
  const activeFilter = used.some((c) => c.name === filter) ? filter : null;
  const visible = activeFilter === null ? items : items.filter((i) => i.category === activeFilter);
  const groups = groupItems(visible, today);
  const summary = totals(items, today, settings.defaultCurrency);
  const hidden = hiddenOverdue(items, today, activeFilter);

  function pay(event: MouseEvent, id: string) {
    event.stopPropagation();
    if (event.detail > 1) return;
    const now = Date.now();
    if (now < payLockedUntilRef.current) return;
    payLockedUntilRef.current = now + PAY_COOLDOWN_MS;
    onPay(id);
  }

  function row(item: Item) {
    const itemStatus = status(item, today);
    return (
      <li key={item.id} className={`row row--${itemStatus}`}>
        <button type="button" className="row-main" onClick={() => onEdit(item)}>
          <CategoryBadge category={findCategory(categories, item.category)} />
          <span className="row-text">
            <span className="row-name">{item.name}</span>
            <span className={`row-due row-due--${itemStatus}`}>{formatDueText(item, today)}</span>
          </span>
          {item.amount !== undefined && (
            <span className="row-amount">
              {formatMoney(item.amount, item.currency || settings.defaultCurrency)}
            </span>
          )}
        </button>
        {!item.completed && (
          <button
            type="button"
            className="pay-btn"
            title="Marcar como pagado"
            aria-label={`Marcar ${item.name} como pagado`}
            onClick={(event) => pay(event, item.id)}
          >
            <Check size={18} aria-hidden />
          </button>
        )}
      </li>
    );
  }

  const section = (title: string, list: Item[], tone = '') =>
    list.length > 0 && (
      <section>
        <h2 className={`group-title ${tone}`}>{title}</h2>
        <ul className="rows">{list.map(row)}</ul>
      </section>
    );

  return (
    <div className="home">
      {items.length > 0 && (
        <div className={`total-card ${summary.overdueCount > 0 ? 'total-card--alert' : ''}`}>
          <span className="total-label">Por pagar en 7 días</span>
          <span className="total-value">
            {summary.byCurrency.length === 0
              ? 'Sin montos'
              : summary.byCurrency.map((t) => formatMoney(t.total, t.currency)).join('  +  ')}
          </span>
          <span className="total-meta">
            {summary.overdueCount} {summary.overdueCount === 1 ? 'vencido' : 'vencidos'} ·{' '}
            {summary.upcomingCount} {summary.upcomingCount === 1 ? 'próximo' : 'próximos'}
          </span>
        </div>
      )}

      {used.length > 1 && (
        <div className="chips" role="group" aria-label="Filtrar por categoría">
          <button
            type="button"
            className={`chip-btn ${activeFilter === null ? 'chip-btn--on' : ''}`}
            onClick={() => setFilter(null)}
          >
            Todo
          </button>
          {used.map((c) => (
            <button
              key={c.name}
              type="button"
              className={`chip-btn ${activeFilter === c.name ? 'chip-btn--on' : ''}`}
              onClick={() => setFilter(c.name)}
            >
              <span className={`dot cat--${c.color}`} />
              {c.name}
            </button>
          ))}
        </div>
      )}

      {hidden > 0 && (
        <button type="button" className="hidden-warning" onClick={() => setFilter(null)}>
          <TriangleAlert size={15} aria-hidden />
          Hay {hidden} {hidden === 1 ? 'vencido' : 'vencidos'} en otras categorías. Ver todo
        </button>
      )}

      {section('Vencido', groups.overdue, 'group-title--overdue')}
      {section('Esta semana', groups.week)}
      {section('Más adelante', groups.later)}

      {groups.completed.length > 0 && (
        <details className="completed-section">
          <summary>Completados ({groups.completed.length})</summary>
          <ul className="rows">{groups.completed.map(row)}</ul>
        </details>
      )}

      {footer}
    </div>
  );
}
