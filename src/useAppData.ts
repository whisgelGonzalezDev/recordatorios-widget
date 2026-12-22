import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { AppData } from './domain/types';
import { DataError, parseData } from './storage';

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

    async function load() {
      let path: string | null = null;
      try {
        path = await invoke<string>('data_path');
      } catch {
        // The file path is shown for recovery; loading can proceed without it.
      }

      try {
        const raw = await invoke<string | null>('load_data');
        const parsed = parseData(raw);
        if (cancelled) return;
        dataRef.current = parsed;
        blockedRef.current = false;
        setDataPath(path);
        setData(parsed);
        setError(null);
        setIsDataError(false);
      } catch (err) {
        if (cancelled) return;
        blockedRef.current = true;
        setDataPath(path);
        setData(null);
        setIsDataError(err instanceof DataError);
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el archivo de datos.',
        );
      }
    }

    void load();

    return () => {
      cancelled = true;
      mountedRef.current = false;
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
