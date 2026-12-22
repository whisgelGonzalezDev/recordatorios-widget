import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { todayISO } from './domain/dates';
import {
  hasUrgent,
  planNotification,
  type NotificationMessage,
} from './domain/notify';
import type { AppData } from './domain/types';

const CHECK_INTERVAL_MS = 60_000;

export function useScheduler(
  data: AppData | null,
  apply: (change: (d: AppData) => AppData) => void,
): void {
  const dataRef = useRef<AppData | null>(data);
  const applyRef = useRef(apply);
  const lastAlertRef = useRef<boolean | null>(null);
  const permissionRequestedRef = useRef(false);
  const permissionCheckRef = useRef<Promise<boolean> | null>(null);

  dataRef.current = data;
  applyRef.current = apply;

  function ensurePermission(): Promise<boolean> {
    if (permissionCheckRef.current !== null) {
      return permissionCheckRef.current;
    }

    const promise = (async () => {
      try {
        if (await isPermissionGranted()) {
          return true;
        }
        // Prompt at most once per session to avoid repeating the OS dialog every minute.
        if (permissionRequestedRef.current) {
          return false;
        }
        permissionRequestedRef.current = true;
        return (await requestPermission()) === 'granted';
      } catch (err) {
        console.error('No se pudo verificar el permiso de notificaciones:', err);
        return false;
      } finally {
        permissionCheckRef.current = null;
      }
    })();

    permissionCheckRef.current = promise;
    return promise;
  }

  function runCheck(): void {
    const currentData = dataRef.current;
    if (currentData === null) return;

    const now = new Date();
    const result: { message: NotificationMessage | null; data: AppData } = {
      message: null,
      data: currentData,
    };

    applyRef.current((current) => {
      const plan = planNotification(current, now);
      result.message = plan.message;
      result.data = plan.data;
      return plan.data;
    });

    const urgent = hasUrgent(result.data, todayISO(now));
    if (lastAlertRef.current !== urgent) {
      lastAlertRef.current = urgent;
      void invoke('set_tray_alert', { alert: urgent }).catch((err) => {
        lastAlertRef.current = null;
        console.error('No se pudo actualizar el icono de la bandeja:', err);
      });
    }

    if (result.message !== null) {
      const message = result.message;
      void ensurePermission().then((granted) => {
        if (granted) {
          sendNotification({ title: message.title, body: message.body });
        }
      });
    }
  }

  const ensurePermissionRef = useRef(ensurePermission);
  const runCheckRef = useRef(runCheck);
  ensurePermissionRef.current = ensurePermission;
  runCheckRef.current = runCheck;

  const loaded = data !== null;

  useEffect(() => {
    if (!loaded) return;
    runCheckRef.current();
  }, [data, loaded]);

  useEffect(() => {
    if (!loaded) return;
    void ensurePermissionRef.current();
    const id = window.setInterval(() => {
      runCheckRef.current();
    }, CHECK_INTERVAL_MS);
    return () => {
      window.clearInterval(id);
    };
  }, [loaded]);
}
