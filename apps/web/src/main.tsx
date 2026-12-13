import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import './styles.css';

// No GitHub Pages, o 404.html da raiz é o app. Endereços fora de /app/ voltam para o portal.
const appBase = import.meta.env.BASE_URL;
if (import.meta.env.PROD && !window.location.pathname.startsWith(appBase.replace(/\/$/, ''))) {
  window.location.replace(
    new URL(appBase.endsWith('/app/') ? '../' : '/', window.location.origin + appBase),
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
