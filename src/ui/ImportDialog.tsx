import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { AppData, Draft, Repeat } from '../domain/types';
import type { ParseRowsResult } from '../import/parseRows';

interface ImportDialogProps {
  data: AppData;
  onImport: (drafts: Draft[]) => void;
  onCancel: () => void;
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

function formatAmount(draft: Draft): string | null {
  if (draft.amount === undefined) return null;
  const formatted = new Intl.NumberFormat('es', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(draft.amount);
  return draft.currency ? `${formatted} ${draft.currency}` : formatted;
}

function formatLeadDays(leadDays: number): string {
  if (leadDays === 0) return 'Aviso: mismo día';
  return `Aviso: ${leadDays} ${leadDays === 1 ? 'día' : 'días'} antes`;
}

function draftMeta(draft: Draft): string {
  const parts = [
    draft.category,
    formatDisplayDate(draft.dueDate),
    REPEAT_LABELS[draft.repeat],
  ];
  const amount = formatAmount(draft);
  if (amount !== null) {
    parts.push(amount);
  }
  parts.push(formatLeadDays(draft.leadDays));
  return parts.join(' · ');
}

export function ImportDialog({ data, onImport, onCancel }: ImportDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<'template' | 'reading' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParseRowsResult | null>(null);
  const [selectedDuplicates, setSelectedDuplicates] = useState<Set<number>>(
    () => new Set(),
  );

  async function handleDownloadTemplate() {
    setErrorMessage(null);
    setNotice(null);
    setBusy('template');
    try {
      const [{ save }, { buildTemplate }] = await Promise.all([
        import('@tauri-apps/plugin-dialog'),
        import('../import/template'),
      ]);
      const targetPath = await save({
        defaultPath: 'plantilla-recordatorios.xlsx',
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
      });
      if (targetPath === null) {
        return;
      }
      const bytes = await buildTemplate();
      await invoke('write_file', {
        path: targetPath,
        bytes: Array.from(bytes),
      });
      setNotice('Plantilla guardada.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la plantilla.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    // Reset so picking the same file again still triggers onChange.
    event.currentTarget.value = '';
    if (file === undefined) return;

    setErrorMessage(null);
    setNotice(null);
    setPreview(null);
    setSelectedDuplicates(new Set());
    setFileName(file.name);
    setBusy('reading');

    try {
      const [{ readFile }, { parseRows }, bytes] = await Promise.all([
        import('../import/readFile'),
        import('../import/parseRows'),
        file.arrayBuffer(),
      ]);
      const rows = await readFile(file.name, bytes);
      const parsed = parseRows(rows, data);
      setPreview(parsed);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo seleccionado.',
      );
    } finally {
      setBusy(null);
    }
  }

  function handleToggleDuplicate(index: number) {
    setSelectedDuplicates((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  const totalToImport =
    preview === null ? 0 : preview.valid.length + selectedDuplicates.size;

  function handleConfirmImport() {
    if (preview === null || totalToImport === 0) return;
    const chosenDuplicates = preview.duplicates
      .filter((_, index) => selectedDuplicates.has(index))
      .map((entry) => entry.draft);
    onImport([...preview.valid, ...chosenDuplicates]);
  }

  return (
    <div className="import-dialog">
      <div className="import-head">
        <h2 className="form-title">Importar recordatorios</h2>
        <p className="import-hint">
          Usa la plantilla en Excel (.xlsx) o un archivo CSV separado por coma o
          punto y coma.
        </p>
      </div>

      <div className="import-toolbar">
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy !== null}
          onClick={() => void handleDownloadTemplate()}
        >
          {busy === 'template' ? 'Guardando...' : 'Descargar plantilla'}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={busy !== null}
          onClick={() => fileInputRef.current?.click()}
        >
          {busy === 'reading' ? 'Leyendo...' : 'Seleccionar archivo'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv"
          hidden
          onChange={(event) => void handleFileChange(event)}
        />
      </div>

      {notice !== null && (
        <div className="banner banner-undo" role="status">
          <span>{notice}</span>
        </div>
      )}

      {errorMessage !== null && (
        <div className="banner banner-error" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      {preview !== null && (
        <div className="import-preview">
          {fileName !== null && (
            <p className="import-file">
              Archivo: <strong>{fileName}</strong>
            </p>
          )}

          {preview.valid.length === 0 &&
            preview.duplicates.length === 0 &&
            preview.errors.length === 0 && (
              <p className="import-empty">
                No se encontraron recordatorios para importar en este archivo.
              </p>
            )}

          {preview.valid.length > 0 && (
            <section className="import-section">
              <h3 className="import-section-title">
                Válidas ({preview.valid.length})
              </h3>
              <ul className="import-list">
                {preview.valid.map((draft, index) => (
                  <li key={index} className="import-row">
                    <span className="import-row-name">{draft.name}</span>
                    <span className="import-row-meta">{draftMeta(draft)}</span>
                    {draft.notes.trim() !== '' && (
                      <p className="item-notes">{draft.notes}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {preview.duplicates.length > 0 && (
            <section className="import-section">
              <h3 className="import-section-title">
                Posibles duplicados ({preview.duplicates.length})
              </h3>
              <ul className="import-list">
                {preview.duplicates.map((entry, index) => (
                  <li key={index} className="import-row import-row--duplicate">
                    <label className="import-dup-label">
                      <input
                        type="checkbox"
                        checked={selectedDuplicates.has(index)}
                        onChange={() => handleToggleDuplicate(index)}
                      />
                      <span className="import-dup-body">
                        <span className="import-row-name">
                          Fila {entry.row}: {entry.draft.name}
                        </span>
                        <span className="import-row-meta">
                          {draftMeta(entry.draft)}
                        </span>
                        {entry.draft.notes.trim() !== '' && (
                          <p className="item-notes">{entry.draft.notes}</p>
                        )}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {preview.errors.length > 0 && (
            <section className="import-section">
              <h3 className="import-section-title import-section-title--error">
                Errores ({preview.errors.length})
              </h3>
              <ul className="import-list">
                {preview.errors.map((err, index) => (
                  <li key={index} className="import-row import-row--error">
                    <span className="import-row-name">Fila {err.row}</span>
                    <span className="import-row-meta">{err.reason}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancelar
        </button>
        {preview !== null && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={totalToImport === 0}
            onClick={handleConfirmImport}
          >
            Importar {totalToImport}
          </button>
        )}
      </div>
    </div>
  );
}
