import { useState } from 'react';
import type { FormEvent } from 'react';
import { parseAmount } from '../domain/amount';
import type { Category, Draft, Item, Person, Repeat } from '../domain/types';
import { CategoryBadge } from './CategoryBadge';
import { findCategory } from '../domain/categories';

interface ItemFormProps {
  initialItem: Item | null;
  categories: Category[];
  people: Person[];
  defaultLeadDays: number;
  defaultCurrency: string;
  today: string;
  onSave: (draft: Draft) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

export function ItemForm({
  initialItem,
  categories,
  people,
  defaultLeadDays,
  defaultCurrency,
  today,
  onSave,
  onCancel,
  onDelete,
}: ItemFormProps) {
  const [name, setName] = useState(initialItem?.name ?? '');
  const [category, setCategory] = useState(
    initialItem?.category ?? categories[0]?.name ?? 'Otro',
  );
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [dueDate, setDueDate] = useState(initialItem?.dueDate ?? today);
  const [repeat, setRepeat] = useState<Repeat>(initialItem?.repeat ?? 'none');
  const [amount, setAmount] = useState(
    initialItem?.amount !== undefined ? String(initialItem.amount) : '',
  );
  const [currency, setCurrency] = useState(initialItem?.currency ?? '');
  const [leadDays, setLeadDays] = useState(
    initialItem !== null ? String(initialItem.leadDays) : String(defaultLeadDays),
  );
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [notify, setNotify] = useState<string[]>(initialItem?.notify ?? []);
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    if (trimmedName === '') {
      setValidationError('Ingresa un nombre.');
      return;
    }

    const trimmedCategory = category.trim();
    if (trimmedCategory === '') {
      setValidationError('Ingresa una categoría.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setValidationError('Selecciona una fecha válida.');
      return;
    }

    const trimmedAmount = amount.trim();
    let parsedAmount: number | undefined;
    if (trimmedAmount !== '') {
      const amountResult = parseAmount(trimmedAmount);
      if ('error' in amountResult) {
        setValidationError(amountResult.error);
        return;
      }
      parsedAmount = amountResult.amount;
    }

    const trimmedLeadDays = leadDays.trim();
    let parsedLeadDays = defaultLeadDays;
    if (trimmedLeadDays !== '') {
      const numeric = Number(trimmedLeadDays);
      if (!Number.isInteger(numeric) || numeric < 0) {
        setValidationError(
          'Los días de anticipación deben ser un entero igual o mayor a 0.',
        );
        return;
      }
      parsedLeadDays = numeric;
    }

    const trimmedCurrency = currency.trim().toUpperCase();

    const draft: Draft = {
      name: trimmedName,
      category: trimmedCategory,
      dueDate,
      repeat,
      leadDays: parsedLeadDays,
      notes: notes.trim(),
      notify: notify.filter((id) => people.some((p) => p.id === id)),
      ...(parsedAmount !== undefined ? { amount: parsedAmount } : {}),
      ...(trimmedCurrency !== '' ? { currency: trimmedCurrency } : {}),
    };

    setValidationError(null);
    onSave(draft);
  }

  return (
    <form className="item-form" onSubmit={handleSubmit} noValidate>
      <h2 className="form-title">
        {initialItem === null ? 'Nuevo recordatorio' : 'Editar recordatorio'}
      </h2>

      {validationError !== null && (
        <div className="banner banner-error" role="alert">
          {validationError}
        </div>
      )}

      <div className="field">
        <label htmlFor="item-name">Nombre *</label>
        <input
          id="item-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Ej. Luz, Netflix, Alquiler"
          autoFocus
        />
      </div>

      <div className="preview-line">
        <CategoryBadge category={isNewCategory ? undefined : findCategory(categories, category)} />
        <div className="field">
          <label htmlFor="item-category">Categoría *</label>
          <select
            id="item-category"
            value={isNewCategory ? '' : category}
            onChange={(e) => {
              const value = e.currentTarget.value;
              setIsNewCategory(value === '');
              setCategory(value);
            }}
          >
            {categories.map((entry) => (
              <option key={entry.name} value={entry.name}>{entry.name}</option>
            ))}
            <option value="">Nueva categoría...</option>
          </select>
        </div>
      </div>
      {isNewCategory && (
        <div className="field">
          <label htmlFor="item-new-category">Nombre de la nueva categoría *</label>
          <input
            id="item-new-category"
            type="text"
            maxLength={30}
            value={category}
            onChange={(e) => setCategory(e.currentTarget.value)}
          />
        </div>
      )}

      <div className="field-row">
        <div className="field">
          <label htmlFor="item-due-date">Próxima fecha *</label>
          <input
            id="item-due-date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.currentTarget.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="item-repeat">Se repite *</label>
          <select
            id="item-repeat"
            value={repeat}
            onChange={(e) => setRepeat(e.currentTarget.value as Repeat)}
          >
            <option value="none">No</option>
            <option value="weekly">Semanal</option>
            <option value="monthly">Mensual</option>
            <option value="yearly">Anual</option>
          </select>
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="item-amount">Monto</label>
          <input
            id="item-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.currentTarget.value)}
            placeholder="Opcional"
          />
        </div>

        <div className="field field-currency">
          <label htmlFor="item-currency">Moneda</label>
          <input
            id="item-currency"
            type="text"
            maxLength={10}
            value={currency}
            onChange={(e) => setCurrency(e.currentTarget.value)}
            placeholder={defaultCurrency}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="item-lead-days">Avisar antes (días)</label>
        <input
          id="item-lead-days"
          type="number"
          min="0"
          step="1"
          value={leadDays}
          onChange={(e) => setLeadDays(e.currentTarget.value)}
          placeholder={String(defaultLeadDays)}
        />
      </div>

      <div className="field">
        <label htmlFor="item-notes">Notas</label>
        <textarea
          id="item-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.currentTarget.value)}
          placeholder="Opcional"
        />
      </div>

      {people.length > 0 && (
        <fieldset className="notify">
          <legend>Avisar también a (por correo)</legend>
          {people.map((person) => (
            <label key={person.id}>
              <input
                type="checkbox"
                checked={notify.includes(person.id)}
                onChange={(e) => {
                  const marked = e.currentTarget.checked;
                  setNotify((ids) => (marked ? [...ids, person.id] : ids.filter((id) => id !== person.id)));
                }}
              />
              <span>{person.name}</span>
            </label>
          ))}
        </fieldset>
      )}

      {confirmingDelete && onDelete !== undefined && (
        <div className="confirm-bar" role="alert">
          <span>¿Eliminar este recordatorio?</span>
          <div className="confirm-actions">
            <button type="button" className="btn btn-sm" onClick={() => setConfirmingDelete(false)}>No</button>
            <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>Sí, eliminar</button>
          </div>
        </div>
      )}

      <div className="form-actions">
        {onDelete !== undefined && (
          <button type="button" className="btn btn-ghost btn-ghost-danger push-left" onClick={() => setConfirmingDelete(true)}>
            Eliminar
          </button>
        )}
        <button type="button" className="btn" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary">
          {initialItem === null ? 'Agregar' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}
