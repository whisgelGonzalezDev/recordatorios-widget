import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Draft, Item, Repeat } from '../domain/types';

interface ItemFormProps {
  initialItem: Item | null;
  categories: string[];
  defaultCurrency: string;
  today: string;
  onSave: (draft: Draft) => void;
  onCancel: () => void;
}

export function ItemForm({
  initialItem,
  categories,
  defaultCurrency,
  today,
  onSave,
  onCancel,
}: ItemFormProps) {
  const [name, setName] = useState(initialItem?.name ?? '');
  const [category, setCategory] = useState(
    initialItem?.category ?? categories[0] ?? 'Pago',
  );
  const [dueDate, setDueDate] = useState(initialItem?.dueDate ?? today);
  const [repeat, setRepeat] = useState<Repeat>(initialItem?.repeat ?? 'none');
  const [amount, setAmount] = useState(
    initialItem?.amount !== undefined ? String(initialItem.amount) : '',
  );
  const [currency, setCurrency] = useState(initialItem?.currency ?? '');
  const [leadDays, setLeadDays] = useState(
    initialItem !== null ? String(initialItem.leadDays) : '3',
  );
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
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
      const normalized =
        trimmedAmount.includes(',') && !trimmedAmount.includes('.')
          ? trimmedAmount.replace(',', '.')
          : trimmedAmount;
      const numeric = Number(normalized);
      if (!Number.isFinite(numeric) || numeric < 0) {
        setValidationError('Ingresa un monto válido (0 o mayor).');
        return;
      }
      parsedAmount = numeric;
    }

    const trimmedLeadDays = leadDays.trim();
    let parsedLeadDays = 3;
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

      <div className="field">
        <label htmlFor="item-category">Categoría *</label>
        <input
          id="item-category"
          type="text"
          list="recordatorios-categories"
          value={category}
          onChange={(e) => setCategory(e.currentTarget.value)}
          placeholder="Pago, Suscripción, Otro o nueva"
        />
        <datalist id="recordatorios-categories">
          {categories.map((entry) => (
            <option key={entry} value={entry} />
          ))}
        </datalist>
      </div>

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
          placeholder="3"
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

      <div className="form-actions">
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
