import { useEffect } from 'react';
import type { ThemePreference } from './db';

export const THEME_STORAGE_KEY = 'marandu-theme';

export function applyTheme(theme: ThemePreference): void {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  try {
    // Só a preferência de tema (não sensível), para o script de inicialização evitar o "piscar".
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* armazenamento indisponível */
  }
}

export function useApplyTheme(theme: ThemePreference): void {
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);
}
