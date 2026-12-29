import { useEffect, useState } from 'react';
import { ArrowLeft, FileSpreadsheet, Plus, Settings as SettingsIcon, Shapes } from 'lucide-react';
import { sendNotification } from '@tauri-apps/plugin-notification';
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
import { useWorkday } from './useWorkday';
import { MyDay } from './ui/MyDay';
import { DaySummary } from './ui/DaySummary';
import { ImportDialog } from './ui/ImportDialog';
import { ItemForm } from './ui/ItemForm';
import { Home } from './ui/Home';
import { CategoryManager } from './ui/CategoryManager';
import { Checklist } from './ui/Checklist';
import { Slides } from './ui/Slides';
import { NotificationsOff, TestResult, type TestState } from './ui/NotificationGuide';
import { useNotificationsBlocked } from './useNotificationsBlocked';
import { completeStep, dismissChecklist, markSeen, pendingSlides, restartTour, visibleSteps } from './domain/onboarding';
import type { StepId } from './domain/releases';
import { SettingsScreen } from './ui/SettingsScreen';
import { useAutoBackup } from './useAutoBackup';
import { useTheme } from './useTheme';
import './App.css';

function App() {
  const { data, error, dataPath, isDataError, apply } = useAppData();
  const [today, setToday] = useState(() => todayISO(new Date()));
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const [view, setView] = useState<'home' | 'import' | 'categories' | 'settings'>('home');
  // Null until something picks a tab: people with data start on their day, new ones on payments.
  const [tab, setTab] = useState<'day' | 'summary' | 'payments' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    if (notice === null) return;
    const id = window.setTimeout(() => setNotice(null), 6_000);
    return () => window.clearTimeout(id);
  }, [notice]);

  useScheduler(data, apply);
  // Only the tab changes, so an open form or settings stay under the person's hands.
  useWorkday(data, apply, (screen) => {
    setTab(screen);
    // Nobody is looking at the window, so bring it back to where the question is.
    if (!document.hasFocus()) setView((v) => (v === 'settings' || v === 'categories' ? 'home' : v));
  });

  useEffect(() => {
    // Decided once: adding the first payment must not jump to another tab.
    if (data !== null && tab === null) {
      setTab(data.items.length + data.tasks.length > 0 ? 'day' : 'payments');
    }
  }, [data, tab]);
  const { error: backupError } = useAutoBackup(data, apply);
  useTheme(data?.settings.theme);
  const { blocked, refresh, openSettings: openNotificationSettings } = useNotificationsBlocked();
  const [testState, setTestState] = useState<TestState>(null);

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

  const finishStep = (id: StepId) => apply((d) => completeStep(d, id));

  function goHome() {
    setEditing(undefined);
    setView('home');
    setNotice(null);
  }

  function openSettings() {
    setNotice(null);
    setView('settings');
  }

  function handleSaveItem(draft: Draft) {
    if (editing === null) {
      apply((d) => completeStep(addItems(d, [draft]), 'create'));
    } else if (editing !== undefined) {
      const targetId = editing.id;
      apply((d) => updateItem(d, targetId, draft));
    }
    goHome();
  }

  function handleImport(drafts: Draft[]) {
    if (drafts.length > 0) {
      apply((d) => completeStep(addItems(d, drafts), 'import'));
    }
    goHome();
  }

  async function sendTestNotification() {
    setNotice(null);
    // Sending while Windows has toasts off would claim success for something nobody sees.
    if (await refresh()) {
      setTestState('help');
      return;
    }
    try {
      sendNotification({ title: 'Recordatorios', body: 'Así se verá un aviso de vencimiento.' });
      setTestState('asking');
    } catch {
      setNotice('No se pudo enviar el aviso de prueba.');
    }
  }

  function confirmTest() {
    setTestState(null);
    setNotice('Listo, los avisos funcionan.');
    finishStep('test');
  }

  function openStep(id: StepId) {
    if (id === 'create') setEditing(null);
    else if (id === 'day') setTab('day');
    else if (id === 'import') setView('import');
    else if (id === 'category') setView('categories');
    else if (id === 'test') void sendTestNotification();
    else {
      openSettings();
      if (id === 'autostart') finishStep('autostart');
    }
  }

  const slides = pendingSlides(data.onboarding);
  if (slides.length > 0) {
    return (
      <main className="app-shell">
        <Slides slides={slides} onDone={() => apply(markSeen)} />
      </main>
    );
  }

  const isMain = editing === undefined && view === 'home';
  const screen = tab ?? 'payments';
  const isHome = isMain && screen === 'payments';
  const steps = visibleSteps(data.onboarding);
  const showChecklist = !data.onboarding.checklistDismissed && steps.some((s) => !s.done);
  const checklist = showChecklist ? (
    <Checklist
      steps={steps}
      folded={data.items.length > 0}
      onOpen={openStep}
      onDismiss={() => apply(dismissChecklist)}
    />
  ) : null;

  return (
    <main className="app-shell">
      <header className="app-header">
        {isMain ? (
          <nav className="segmented tabs">
            <button type="button" aria-pressed={screen !== 'payments'} className={`chip-btn ${screen !== 'payments' ? 'chip-btn--on' : ''}`} onClick={() => setTab('day')}>Mi día</button>
            <button type="button" aria-pressed={screen === 'payments'} className={`chip-btn ${screen === 'payments' ? 'chip-btn--on' : ''}`} onClick={() => setTab('payments')}>Pagos</button>
          </nav>
        ) : (
          <h1>Recordatorios</h1>
        )}
        {isMain && !isHome && (
          <div className="header-actions">
            <button type="button" className="icon-btn" title="Ajustes" aria-label="Ajustes" onClick={openSettings}>
              <SettingsIcon size={18} aria-hidden />
            </button>
          </div>
        )}
        {isHome && (
          <div className="header-actions">
            <button type="button" className="icon-btn" title="Importar" aria-label="Importar" onClick={() => setView('import')}>
              <FileSpreadsheet size={18} aria-hidden />
            </button>
            <button type="button" className="icon-btn" title="Categorías" aria-label="Categorías" onClick={() => setView('categories')}>
              <Shapes size={18} aria-hidden />
            </button>
            <button type="button" className="icon-btn" title="Ajustes" aria-label="Ajustes" onClick={openSettings}>
              <SettingsIcon size={18} aria-hidden />
            </button>
            <button type="button" className="icon-btn icon-btn--primary" title="Agregar" aria-label="Agregar" onClick={() => setEditing(null)}>
              <Plus size={20} aria-hidden />
            </button>
          </div>
        )}
        {view === 'settings' && editing === undefined && (
          <button type="button" className="icon-btn" title="Volver" aria-label="Volver" onClick={goHome}>
            <ArrowLeft size={18} aria-hidden />
          </button>
        )}
      </header>

      {error !== null && <div className="banner banner-error" role="alert">{error}</div>}
      {notice !== null && <div className="banner banner-undo" role="status">{notice}</div>}

      {isMain && backupError !== null && (
        <button type="button" className="hidden-warning" onClick={openSettings}>
          La copia automática falló. Toca aquí para revisarla.
        </button>
      )}
      {isMain && blocked && testState === null && (
        <NotificationsOff onOpenSettings={openNotificationSettings} />
      )}
      {editing === undefined && (view === 'home' || view === 'settings') && (
        <TestResult
          state={testState}
          onYes={confirmTest}
          onNo={() => setTestState('help')}
          onRetry={() => void sendTestNotification()}
          onClose={() => setTestState(null)}
          onOpenSettings={openNotificationSettings}
        />
      )}

      {isHome && data.lastPaid !== null && (
        <div className="banner banner-undo">
          <span className="undo-text">
            Pagado: <strong>{data.lastPaid.name}</strong>
          </span>
          <button type="button" className="btn btn-sm" onClick={() => apply(undoPaid)}>Deshacer</button>
        </div>
      )}

      <section className="app-content">
        {editing !== undefined ? (
          <ItemForm
            key={editing?.id ?? 'new'}
            initialItem={editing}
            categories={data.categories}
            people={data.people}
            defaultCurrency={data.settings.defaultCurrency}
            defaultLeadDays={data.settings.defaultLeadDays}
            today={today}
            onSave={handleSaveItem}
            onCancel={goHome}
            onDelete={
              editing === null
                ? undefined
                : () => {
                    const targetId = editing.id;
                    apply((d) => deleteItem(d, targetId));
                    goHome();
                  }
            }
          />
        ) : view === 'import' ? (
          <ImportDialog data={data} onImport={handleImport} onCancel={goHome} />
        ) : view === 'categories' ? (
          <CategoryManager
            data={data}
            onChange={(change) => apply((d) => completeStep(change(d), 'category'))}
            onClose={goHome}
          />
        ) : view === 'settings' ? (
          <SettingsScreen
            data={data}
            onChange={apply}
            onTestNotification={() => void sendTestNotification()}
            onRestartTour={() => {
              goHome();
              apply(restartTour);
            }}
            backupError={backupError}
          />
        ) : screen === 'summary' ? (
          <DaySummary data={data} onChange={apply} onBack={() => setTab('day')} />
        ) : screen === 'day' ? (
          <MyDay data={data} onChange={apply} onPayments={() => setTab('payments')} onSummary={() => setTab('summary')} />
        ) : data.items.length === 0 ? (
          checklist ?? (
            <div className="empty-hero">
              <p className="hero-title">Nada pendiente</p>
              <p className="hero-sub">Agrega lo próximo que no quieras olvidar.</p>
              <button type="button" className="btn btn-primary btn-wide" onClick={() => setEditing(null)}>
                Agregar recordatorio
              </button>
            </div>
          )
        ) : (
          <Home
            filter={filter}
            onFilter={setFilter}
            data={data}
            today={today}
            onPay={(id) => apply((d) => payItem(d, id))}
            onEdit={setEditing}
            footer={checklist}
          />
        )}
      </section>
    </main>
  );
}

export default App;
