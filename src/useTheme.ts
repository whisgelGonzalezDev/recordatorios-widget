import { useEffect } from 'react';
import type { Theme } from './domain/types';

export function useTheme(theme: Theme | undefined): void {
  useEffect(() => {
    document.documentElement.dataset.theme = theme ?? 'system';
  }, [theme]);
}
