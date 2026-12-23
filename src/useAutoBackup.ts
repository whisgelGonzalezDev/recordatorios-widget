import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { BACKUPS_KEPT, backupContent, backupFileName } from './domain/backup';
import { todayISO } from './domain/dates';
import type { AppData } from './domain/types';

const WRITE_DELAY_MS = 1_500;
const RETRY_MS = 60 * 60 * 1000;
export const WRITTEN_KEY = 'lastBackupContent';

export function useAutoBackup(
  data: AppData | null,
  apply: (change: (d: AppData) => AppData) => void,
): { error: string | null } {
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const dataRef = useRef(data);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  dataRef.current = data;

  const dir = data?.settings.backupDir ?? null;
  const content = data === null ? null : backupContent(data);

  useEffect(() => {
    if (dir === null || content === null) {
      setError(null);
      return;
    }
    // Survives restarts so that opening the app without changes does not add a copy.
    const stamp = `${dir}\n${content}`;

    const timer = window.setTimeout(() => {
      queueRef.current = queueRef.current.then(async () => {
        const current = dataRef.current;
        // An empty list (a fresh install) must never take the place of real copies.
        if (current === null || current.items.length === 0) return;
        const written = localStorage.getItem(WRITTEN_KEY);
        const today = todayISO(new Date());
        try {
          if (written === stamp && (await invoke<string | null>('latest_backup', { dir })) !== null) {
            setError(null);
            return;
          }
          await invoke('write_backup', {
            dir,
            name: backupFileName(today),
            json: JSON.stringify(current, null, 2),
            keep: BACKUPS_KEPT,
            // The first write to a folder must not replace a copy made by another install.
            keepExisting: written === null || !written.startsWith(`${dir}\n`),
          });
          localStorage.setItem(WRITTEN_KEY, stamp);
          setError(null);
          apply((d) =>
            d.settings.lastBackupDate === today
              ? d
              : { ...d, settings: { ...d.settings, lastBackupDate: today } },
          );
        } catch (err) {
          setError(String(err));
        }
      });
    }, WRITE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [dir, content, retry, apply]);

  useEffect(() => {
    if (error === null) return;
    const timer = window.setTimeout(() => setRetry((n) => n + 1), RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [error, retry]);

  return { error };
}
