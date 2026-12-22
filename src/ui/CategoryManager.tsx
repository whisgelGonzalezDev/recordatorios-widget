import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  addCategory, CATEGORY_COLORS, CATEGORY_ICONS, countByCategory, deleteCategory,
  FALLBACK_CATEGORY, updateCategory,
} from '../domain/categories';
import type { AppData, Category } from '../domain/types';
import { CategoryBadge, ICONS } from './CategoryBadge';

interface Props {
  data: AppData;
  onChange: (change: (d: AppData) => AppData) => void;
  onClose: () => void;
}

export function CategoryManager({ data, onChange, onClose }: Props) {
  // null: list; original === null: creating.
  const [editor, setEditor] = useState<{ original: string | null; draft: Category } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  function open(original: Category | null) {
    setError(null);
    setConfirming(false);
    setEditor({
      original: original?.name ?? null,
      draft: original ?? { name: '', color: 'teal', icon: 'tag' },
    });
  }

  if (editor === null) {
    return (
      <div className="panel">
        <h2 className="form-title">Categorías</h2>
        <ul className="rows">
          {data.categories.map((c) => {
            const count = countByCategory(data, c.name);
            return (
              <li key={c.name} className="row">
                <button type="button" className="row-main" onClick={() => open(c)}>
                  <CategoryBadge category={c} />
                  <span className="row-text">
                    <span className="row-name">{c.name}</span>
                    <span className="row-due">
                      {count} {count === 1 ? 'recordatorio' : 'recordatorios'}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Volver</button>
          <button type="button" className="btn btn-primary" onClick={() => open(null)}>
            <Plus size={16} aria-hidden /> Nueva
          </button>
        </div>
      </div>
    );
  }

  const { original, draft } = editor;
  const isFallback = original === FALLBACK_CATEGORY;
  const set = (change: Partial<Category>) =>
    setEditor({ original, draft: { ...draft, ...change } });

  function save() {
    const run = (d: AppData) =>
      original === null ? addCategory(d, draft) : updateCategory(d, original, draft);
    const result = run(data);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    onChange((d) => {
      const next = run(d);
      return 'error' in next ? d : next.data;
    });
    setEditor(null);
  }

  const affected = original === null ? 0 : countByCategory(data, original);

  return (
    <div className="panel">
      <h2 className="form-title">{original === null ? 'Nueva categoría' : 'Editar categoría'}</h2>
      {error !== null && <div className="banner banner-error" role="alert">{error}</div>}
      <div className="preview-line">
        <CategoryBadge category={draft} size={44} />
        <div className="field">
          <label htmlFor="category-name">Nombre</label>
          <input
            id="category-name"
            value={draft.name}
            disabled={isFallback}
            maxLength={30}
            onChange={(e) => set({ name: e.currentTarget.value })}
          />
        </div>
      </div>
      <div className="swatches" role="group" aria-label="Color">
        {CATEGORY_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`swatch cat--${color} ${draft.color === color ? 'swatch--on' : ''}`}
            aria-label={`Color ${color}`}
            aria-pressed={draft.color === color}
            onClick={() => set({ color })}
          />
        ))}
      </div>
      <div className="icon-grid" role="group" aria-label="Icono">
        {CATEGORY_ICONS.map((key) => {
          const Icon = ICONS[key];
          return (
            <button
              key={key}
              type="button"
              className={`icon-choice ${draft.icon === key ? 'icon-choice--on' : ''}`}
              aria-label={`Icono ${key}`}
              aria-pressed={draft.icon === key}
              onClick={() => set({ icon: key })}
            >
              <Icon size={18} aria-hidden />
            </button>
          );
        })}
      </div>

      {confirming && original !== null ? (
        <div className="confirm-bar" role="alert">
          <span>
            {affected === 0
              ? '¿Eliminar esta categoría?'
              : `¿Eliminar? ${affected} ${affected === 1 ? 'recordatorio pasa' : 'recordatorios pasan'} a "${FALLBACK_CATEGORY}".`}
          </span>
          <div className="confirm-actions">
            <button type="button" className="btn btn-sm" onClick={() => setConfirming(false)}>No</button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => {
                onChange((d) => deleteCategory(d, original));
                setEditor(null);
              }}
            >
              Sí, eliminar
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          {original !== null && !isFallback && (
            <button type="button" className="btn btn-ghost btn-ghost-danger push-left" onClick={() => setConfirming(true)}>
              Eliminar
            </button>
          )}
          <button type="button" className="btn" onClick={() => setEditor(null)}>Cancelar</button>
          <button type="button" className="btn btn-primary" onClick={save}>Guardar</button>
        </div>
      )}
    </div>
  );
}
