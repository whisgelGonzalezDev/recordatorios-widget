import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { BACKUPS_KEPT, backupContent, backupFileName, readBackup, restoreData } from '../domain/backup';
import { todayISO } from '../domain/dates';
import { WRITTEN_KEY } from '../useAutoBackup';
import { completeStep } from '../domain/onboarding';
import type { AppData, Settings, Theme } from '../domain/types';
import { EmailGuide } from './EmailGuide';
import { WorkdaySettings } from './WorkdaySettings';
import { formatDisplayDate } from './format';

interface Props {
  data: AppData;
  onChange: (change: (d: AppData) => AppData) => void;
  onTestNotification: () => void;
  onRestartTour: () => void;
  backupError: string | null;
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Como Windows' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

interface Pending {
  data: AppData;
  fileName: string;
  date: string;
  fromFolder: boolean;
}

const count = (n: number) => `${n} ${n === 1 ? 'recordatorio' : 'recordatorios'}`;

export function SettingsScreen({
  data, onChange, onTestNotification, onRestartTour, backupError,
}: Props) {
  const { settings } = data;
  const [currency, setCurrency] = useState(settings.defaultCurrency);
  const [time, setTime] = useState(settings.dailyTime);
  const [lead, setLead] = useState(String(settings.defaultLeadDays));
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const set = (change: Partial<Settings>) =>
    onChange((d) => ({ ...d, settings: { ...d.settings, ...change } }));
  const report = (text: string, isError = false) => setMessage({ text, isError });

  function commitCurrency() {
    const next = currency.trim().toUpperCase();
    if (next === '') setCurrency(settings.defaultCurrency);
    else {
      setCurrency(next);
      set({ defaultCurrency: next });
    }
  }

  function commitLead() {
    const next = Number(lead);
    if (lead.trim() === '' || !Number.isInteger(next) || next < 0 || next > 365) {
      setLead(String(settings.defaultLeadDays));
    } else set({ defaultLeadDays: next });
  }

  async function loadCopy(path: string, fromFolder: boolean): Promise<Pending> {
    const file = await invoke<{ json: string; modified: number }>('read_backup', { path });
    return {
      data: readBackup(file.json),
      fileName: path.split(/[\\/]/).pop() ?? path,
      date: formatDisplayDate(todayISO(new Date(file.modified))),
      fromFolder,
    };
  }

  /** The script keeps reading the last copy in Drive, so that one has to say "off". */
  async function silenceFolder() {
    if (!settings.emailAlerts || settings.backupDir === null) return;
    const off = { ...data, settings: { ...settings, emailAlerts: false } };
    try {
      await invoke('write_backup', {
        dir: settings.backupDir,
        name: backupFileName(todayISO(new Date())),
        json: JSON.stringify(off, null, 2),
        keep: BACKUPS_KEPT,
        keepExisting: false,
      });
    } catch {
      report(
        'No se pudo avisar a la carpeta anterior. Si siguen llegando correos, borra el activador en script.google.com.',
        true,
      );
    }
  }

  async function disableFolder() {
    await silenceFolder();
    set({ backupDir: null });
  }

  async function chooseFolder() {
    setMessage(null);
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const dir = await open({ directory: true, title: 'Carpeta para las copias' });
      if (typeof dir !== 'string') return;
      try {
        // Someone reinstalling picks the old folder first: offer what is in it.
        const latest = await invoke<string | null>('latest_backup', { dir });
        if (latest !== null) {
          const found = await loadCopy(latest, true);
          if (backupContent(found.data) !== backupContent(data)) setPending(found);
        }
      } catch {
        report('La carpeta tiene una copia que no se pudo leer.', true);
      }
      // Forces a copy now. Choosing the same folder again keeps it ours, so an empty list reaches it.
      if (dir === settings.backupDir) localStorage.setItem(WRITTEN_KEY, `${dir}\n`);
      else {
        await silenceFolder();
        localStorage.removeItem(WRITTEN_KEY);
      }
      onChange((d) =>
        completeStep({ ...d, settings: { ...d.settings, backupDir: dir } }, 'backup'),
      );
    } catch (err) {
      report(`No se pudo elegir la carpeta: ${String(err)}`, true);
    }
  }

  async function saveCopy() {
    setMessage(null);
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const path = await save({
        // A different name keeps manual copies out of the automatic rotation.
        defaultPath: `mi-copia-${backupFileName(todayISO(new Date()))}`,
        filters: [{ name: 'Copia de recordatorios', extensions: ['json'] }],
      });
      if (path === null) return;
      const bytes = Array.from(new TextEncoder().encode(JSON.stringify(data, null, 2)));
      await invoke('write_file', { path, bytes });
      report('Copia guardada.');
    } catch (err) {
      report(`No se pudo guardar la copia: ${String(err)}`, true);
    }
  }

  async function pickCopy() {
    setMessage(null);
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const path = await open({
        filters: [{ name: 'Copia de recordatorios', extensions: ['json'] }],
      });
      if (typeof path !== 'string') return;
      setPending(await loadCopy(path, false));
    } catch (err) {
      report(err instanceof Error ? err.message : `No se pudo leer el archivo: ${String(err)}`, true);
    }
  }

  async function confirmRestore() {
    if (pending === null) return;
    try {
      // What is on screen now must be recoverable before it is replaced.
      await invoke('save_before_restore', { json: JSON.stringify(data, null, 2) });
    } catch (err) {
      report(`No se restauró: no se pudo guardar lo actual (${String(err)}).`, true);
      return;
    }
    const incoming = pending.data;
    onChange((d) => restoreData(d, incoming));
    setCurrency(incoming.settings.defaultCurrency);
    setLead(String(incoming.settings.defaultLeadDays));
    setTime(incoming.settings.dailyTime);
    setPending(null);
    report('Copia restaurada.');
  }

  return (
    <div className="panel">
      <section className="settings-section">
        <h2 className="group-title">Avisos</h2>
        <label className="settings-line">
          <span>Hora del aviso diario</span>
          <input
            type="time"
            value={time}
            // Saving while typing would let a half-written hour fire today's notification.
            onChange={(e) => setTime(e.currentTarget.value)}
            onBlur={() => (time === '' ? setTime(settings.dailyTime) : set({ dailyTime: time }))}
          />
        </label>
        <label className="settings-line">
          <span>Avisar antes (días, en los nuevos)</span>
          <input type="number" min={0} max={365} value={lead}
            onChange={(e) => setLead(e.currentTarget.value)} onBlur={commitLead} />
        </label>
        <button type="button" className="btn" onClick={onTestNotification}>Probar aviso</button>
      </section>

      {/* Remounts after a restore so the drafts show the restored values. */}
      <WorkdaySettings key={`${settings.workStart}${settings.workEnd}${settings.idleMinutes}`} settings={settings} set={set} />

      <EmailGuide data={data} onChange={onChange} onChooseFolder={() => void chooseFolder()} />

      <section className="settings-section">
        <h2 className="group-title">Apariencia</h2>
        <div className="segmented" role="group" aria-label="Tema">
          {THEMES.map((t) => (
            <button key={t.value} type="button" aria-pressed={settings.theme === t.value}
              className={`chip-btn ${settings.theme === t.value ? 'chip-btn--on' : ''}`}
              onClick={() => set({ theme: t.value })}>
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h2 className="group-title">Tus datos</h2>
        {settings.backupDir === null ? (
          <p className="settings-help">
            La copia automática está apagada. Elige una carpeta (por ejemplo, de OneDrive o Google
            Drive) y se guardará una copia cada día que haya cambios.
          </p>
        ) : (
          <p className="settings-help">
            Copia automática en <b className="settings-path">{settings.backupDir}</b>.{' '}
            {settings.lastBackupDate === null
              ? 'Aún no hay ninguna.'
              : `Última: ${formatDisplayDate(settings.lastBackupDate)}.`}{' '}
            Se conservan las últimas {BACKUPS_KEPT}.
          </p>
        )}
        {backupError !== null && (
          <div className="banner banner-error" role="alert">
            No se pudo hacer la copia automática: {backupError}. Elige otra carpeta.
          </div>
        )}
        <div className="guide-actions">
          <button type="button" className="btn btn-primary" onClick={() => void chooseFolder()}>
            {settings.backupDir === null ? 'Elegir carpeta' : 'Cambiar carpeta'}
          </button>
          {settings.backupDir !== null && (
            <button type="button" className="btn" onClick={() => void disableFolder()}>Desactivar</button>
          )}
        </div>
        <div className="guide-actions">
          <button type="button" className="btn" onClick={() => void saveCopy()}>Guardar copia</button>
          <button type="button" className="btn" onClick={() => void pickCopy()}>Restaurar copia</button>
        </div>
        {pending !== null && (
          <div className="confirm-bar confirm-bar--stacked" role="alert">
            <span>
              {pending.fromFolder && 'Esta carpeta ya tiene una copia. '}
              ¿Restaurar <b>{pending.fileName}</b>, del {pending.date}? Trae {count(pending.data.items.length)}; ahora
              tienes {count(data.items.length)}. Lo actual se reemplaza.
            </span>
            <div className="confirm-actions">
              <button type="button" className="btn btn-sm" onClick={() => setPending(null)}>Cancelar</button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => void confirmRestore()}>
                Sí, restaurar
              </button>
            </div>
          </div>
        )}
        {message !== null && (
          <div className={`banner ${message.isError ? 'banner-error' : 'banner-undo'}`} role="status">
            {message.text}
          </div>
        )}
      </section>

      <section className="settings-section">
        <h2 className="group-title">General</h2>
        <label className="settings-line">
          <span>Moneda por defecto</span>
          <input maxLength={10} value={currency}
            onChange={(e) => setCurrency(e.currentTarget.value)} onBlur={commitCurrency} />
        </label>
        <label className="settings-checkbox">
          <input type="checkbox" checked={settings.autostart}
            onChange={(e) => set({ autostart: e.currentTarget.checked })} />
          <span>Iniciar con Windows</span>
        </label>
        <button type="button" className="btn" onClick={onRestartTour}>Ver el recorrido de nuevo</button>
      </section>
    </div>
  );
}
