import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

export function useNotificationsBlocked() {
  const [blocked, setBlocked] = useState(false);

  const refresh = useCallback(async () => {
    let next = false;
    try {
      next = (await invoke<boolean>('notifications_blocked')) === true;
    } catch (err) {
      console.error('No se pudo consultar el estado de los avisos:', err);
    }
    setBlocked(next);
    return next;
  }, []);

  useEffect(() => {
    void refresh();
    // Coming back from Windows settings focuses the window again.
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const openSettings = useCallback(() => {
    void invoke('open_notification_settings').catch((err) => {
      console.error('No se pudo abrir la configuración de Windows:', err);
    });
  }, []);

  return { blocked, refresh, openSettings };
}
