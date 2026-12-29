import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { sendNotification } from '@tauri-apps/plugin-notification';
import { planWorkday, type Workday } from './domain/tasks';
import type { AppData } from './domain/types';

const TICK_MS = 15_000;

export function useWorkday(
  data: AppData | null,
  apply: (change: (d: AppData) => AppData) => void,
  onScreen: (screen: 'day' | 'summary') => void,
): void {
  const loaded = data !== null;
  const onScreenRef = useRef(onScreen);
  onScreenRef.current = onScreen;

  useEffect(() => {
    if (!loaded) return;
    let busy = false;
    let cancelled = false;

    async function run() {
      if (busy) return;
      busy = true;
      try {
        // An unknown idle time counts as present; absence is still caught by the gap between ticks.
        const idle = await invoke<number>('idle_ms').catch(() => 0);
        if (cancelled) return;
        const out: { plan: Workday | null } = { plan: null };
        apply((current) => {
          out.plan = planWorkday(current, new Date(), idle);
          return out.plan.data;
        });
        const plan = out.plan;
        if (plan === null) return;
        if (plan.screen !== null) onScreenRef.current(plan.screen);
        if (plan.openWindow) {
          void invoke('show_window').catch((err) => console.error('No se pudo abrir la ventana:', err));
        }
        if (plan.message !== null) sendNotification(plan.message);
      } finally {
        busy = false;
      }
    }

    void run();
    const id = window.setInterval(() => void run(), TICK_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [loaded, apply]);
}
