import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  disable as disableAutostart,
  enable as enableAutostart,
  isEnabled as isAutostartEnabled,
} from '@tauri-apps/plugin-autostart';
import { todayISO } from './domain/dates';
import {
  addItems,
  deleteItem,
  payItem,
  undoPaid,
  updateItem,
} from './domain/items';
import type { Draft, Item } from './domain/types';
import { useAppData } from './useAppData';
import { useScheduler } from './useScheduler';
import { ImportDialog } from './ui/ImportDialog';
import { ItemForm } from './ui/ItemForm';
import { ItemList } from './ui/ItemList';
import './App.css';

function App() {
  const { data, error, dataPath, isDataError, apply } = useAppData();
  const [today, setToday] = useState(() => todayISO(new Date()));
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [currencyDraft, setCurrencyDraft] = useState('');

  useScheduler(data, apply);

  const autostartEnabled = data?.settings.autostart;

  useEffect(() => {
    // Only touch the OS startup entry in production builds so dev runs do not register it.
    if (!import.meta.env.PROD || autostartEnabled === undefined) return;

    let cancelled = false;
    async function syncAutostart() {
      try {
        const current = await isAutostartEnabled();
        if (cancelled) return;
        if (autostartEnabled && !current) {
          await enableAutostart();
        } else if (!autostartEnabled && current) {
          await disableAutostart();
        }
      } catch (err) {
        console.error('No se pudo sincronizar el inicio automático:', err);
      }
    }

    void syncAutostart();
    return () => {
      cancelled = true;
    };
  }, [autostartEnabled]);

  useEffect(() => {
    const refreshToday = () => {
      const next = todayISO(new Date());
      setToday((prev) => (prev === next ? prev : next));
    };

    window.addEventListener('focus', refreshToday);
    document.addEventListener('visibilitychange', refreshToday);
    return () => {
      window.removeEventListener('focus', refreshToday);
      document.removeEventListener('visibilitychange', refreshToday);
    };
  }, []);

  if (isDataError || (data === null && error !== null)) {
    return (
      <main className="app-shell">
        <section className="error-screen" role="alert">
          <h1>
            {isDataError
              ? 'No se pudo leer el archivo de datos'
              : 'Error al cargar los datos'}
          </h1>
          <p className="error-message">{error}</p>
          {isDataError && (
            <p className="error-hint">
              La aplicación no modificó ni sobrescribió el archivo.
            </p>
          )}
          <div className="error-path-box">
            <span className="error-path-label">Ubicación del archivo</span>
            <code className="error-path">{dataPath ?? 'Ruta no disponible'}</code>
          </div>
          <p className="error-hint">
            Revisa o mueve el archivo y vuelve a abrir la aplicación.
          </p>
        </section>
      </main>
    );
  }

  if (data === null) {
    return (
      <main className="app-shell">
        <p className="loading-state">Cargando recordatorios...</p>
      </main>
    );
  }

  function handleSaveItem(draft: Draft) {
    if (editing === null) {
      apply((current) => addItems(current, [draft]));
    } else if (editing !== undefined) {
      const targetId = editing.id;
      apply((current) => updateItem(current, targetId, draft));
    }
    setEditing(undefined);
  }

  function handleToggleSettings() {
    if (!showSettings && data !== null) {
      setCurrencyDraft(data.settings.defaultCurrency);
    }
    setShowSettings((open) => !open);
  }

  function handleSaveCurrency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextCurrency = currencyDraft.trim().toUpperCase();
    if (nextCurrency === '') return;

    apply((current) => ({
      ...current,
      settings: {
        ...current.settings,
        defaultCurrency: nextCurrency,
      },
    }));
    setShowSettings(false);
  }

  function handleToggleAutostart(enabled: boolean) {
    apply((current) => ({
      ...current,
      settings: {
        ...current.settings,
        autostart: enabled,
      },
    }));
  }

  function handleImport(drafts: Draft[]) {
    if (drafts.length > 0) {
      apply((current) => addItems(current, drafts));
    }
    setShowImport(false);
  }

  const isMainView = editing === undefined && !showImport;

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Recordatorios</h1>
        {isMainView && (
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setShowSettings(false);
                setShowImport(true);
              }}
            >
              Importar
            </button>
            <button
              type="button"
              className="btn btn-sm"
              aria-expanded={showSettings}
              onClick={handleToggleSettings}
            >
              Ajustes
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setShowSettings(false);
                setEditing(null);
              }}
            >
              Agregar
            </button>
          </div>
        )}
      </header>

      {error !== null && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}

      {isMainView && showSettings && (
        <form className="settings-panel" onSubmit={handleSaveCurrency}>
          <label htmlFor="default-currency">Moneda por defecto</label>
          <div className="settings-row">
            <input
              id="default-currency"
              type="text"
              maxLength={10}
              value={currencyDraft}
              onChange={(e) => setCurrencyDraft(e.currentTarget.value)}
              placeholder="USD"
            />
            <button type="submit" className="btn btn-sm btn-primary">
              Guardar
            </button>
          </div>
          <label className="settings-checkbox" htmlFor="autostart-enabled">
            <input
              id="autostart-enabled"
              type="checkbox"
              checked={data.settings.autostart}
              onChange={(e) => handleToggleAutostart(e.currentTarget.checked)}
            />
            <span>Iniciar con Windows</span>
          </label>
        </form>
      )}

      {isMainView && data.lastPaid !== null && (
        <div className="banner banner-undo">
          <span className="undo-text">
            Pagado: <strong>{data.lastPaid.name}</strong>
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => apply(undoPaid)}
          >
            Deshacer
          </button>
        </div>
      )}

      <section className="app-content">
        {showImport ? (
          <ImportDialog
            data={data}
            onImport={handleImport}
            onCancel={() => setShowImport(false)}
          />
        ) : editing !== undefined ? (
          <ItemForm
            key={editing?.id ?? 'new'}
            initialItem={editing}
            categories={data.categories.map((c) => c.name)}
            defaultCurrency={data.settings.defaultCurrency}
            today={today}
            onSave={handleSaveItem}
            onCancel={() => setEditing(undefined)}
          />
        ) : (
          <ItemList
            items={data.items}
            today={today}
            defaultCurrency={data.settings.defaultCurrency}
            onPay={(id) => apply((current) => payItem(current, id))}
            onEdit={(item) => {
              setShowSettings(false);
              setEditing(item);
            }}
            onDelete={(id) => apply((current) => deleteItem(current, id))}
          />
        )}
      </section>
    </main>
  );
}

export default App;
