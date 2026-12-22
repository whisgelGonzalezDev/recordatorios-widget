import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { AppData } from './domain/types';
import { DataError, needsBackup, parseData } from './storage';

const LOAD_RETRIES = 3;
const LOAD_RETRY_DELAY_MS = 2_000;

export interface UseAppDataResult {
  data: AppData | null;
  error: string | null;
  dataPath: string | null;
  isDataError: boolean;
  apply(change: (d: AppData) => AppData): void;
}

export function useAppData(): UseAppDataResult {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dataPath, setDataPath] = useState<string | null>(null);
  const [isDataError, setIsDataError] = useState(false);

  const dataRef = useRef<AppData | null>(null);
  const blockedRef = useRef(true);
  const mountedRef = useRef(false);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    let retryTimer: number | undefined;

    async function load() {
      let path: string | null = null;
      try {
        path = await invoke<string>('data_path');
      } catch {
        // The file path is shown for recovery; loading can proceed without it.
      }

      let parsed: AppData | null = null;
      let loadError: unknown = null;

      for (let attempt = 0; attempt <= LOAD_RETRIES; attempt++) {
        try {
          const raw = await invoke<string | null>('load_data');
          const next = parseData(raw);
          // The old file must be preserved before anything can overwrite it.
          if (needsBackup(raw)) {
            await invoke('backup_data', { name: 'data.v1.json' }).catch((err: unknown) => {
              throw new Error(`No se pudo guardar la copia de tus datos: ${String(err)}`);
            });
          }
          parsed = next;
          loadError = null;
          break;
        } catch (err) {
          loadError = err;
          if (err instanceof DataError || attempt === LOAD_RETRIES) {
            break;
          }
          if (cancelled) return;
          await new Promise<void>((resolve) => {
            retryTimer = window.setTimeout(() => {
              retryTimer = undefined;
              resolve();
            }, LOAD_RETRY_DELAY_MS);
          });
          if (cancelled) return;
        }
      }

      if (cancelled) return;

      if (parsed !== null) {
        dataRef.current = parsed;
        blockedRef.current = false;
        setDataPath(path);
        setData(parsed);
        setError(null);
        setIsDataError(false);
        return;
      }

      blockedRef.current = true;
      setDataPath(path);
      setData(null);
      setIsDataError(loadError instanceof DataError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'No se pudo cargar el archivo de datos.',
      );
      try {
        await invoke('report_load_error');
      } catch {
        // Error state is already shown in the UI if revealing the window fails.
      }
    }

    void load();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
    };
  }, []);

  const apply = useCallback((change: (d: AppData) => AppData) => {
    if (blockedRef.current || dataRef.current === null) return;

    const next = change(dataRef.current);
    if (next === dataRef.current) return;

    dataRef.current = next;
    setData(next);

    const json = JSON.stringify(next, null, 2);
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        try {
          await invoke('save_data', { json });
          if (mountedRef.current) {
            setError(null);
          }
        } catch (err) {
          if (mountedRef.current) {
            setError(
              err instanceof Error
                ? `No se pudieron guardar los cambios: ${err.message}`
                : 'No se pudieron guardar los cambios.',
            );
          }
        }
      });
  }, []);

  return { data, error, dataPath, isDataError, apply };
}
