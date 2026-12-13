import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { isDesktop } from './lib/desktop';
import { DownloadPage } from './pages/DownloadPage';
import './fonts-free';
import './styles.css';

// No GitHub Pages, o 404.html da raiz é o app. Endereços fora de /app/ voltam para o portal.
const appBase = import.meta.env.BASE_URL;
if (import.meta.env.PROD && !window.location.pathname.startsWith(appBase.replace(/\/$/, ''))) {
  window.location.replace(
    new URL(appBase.endsWith('/app/') ? '../' : '/', window.location.origin + appBase),
  );
}

// O app instalável pelo navegador (PWA) foi descontinuado: remove o Service Worker antigo e
// os caches dele, se ainda existirem neste navegador.
if ('serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => undefined);
  if ('caches' in window)
    void caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => undefined);
}

// Soltar um arquivo fora da área de anexos não abre o arquivo no lugar do app.
for (const type of ['dragover', 'drop'] as const) {
  window.addEventListener(type, (e) => {
    const target = e.target as HTMLElement | null;
    if (!target?.closest?.('[data-drop-zone]')) e.preventDefault();
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      {isDesktop() ? <App /> : <DownloadPage />}
    </BrowserRouter>
  </StrictMode>,
);
