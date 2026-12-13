import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

/**
 * Política de segurança de conteúdo aplicada apenas no build de produção
 * (o servidor de desenvolvimento do Vite injeta scripts inline para recarga a quente).
 * GitHub Pages não permite cabeçalhos HTTP próprios, por isso a política vai em <meta>.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self' http://localhost:11434 http://127.0.0.1:11434 https://gmail.googleapis.com https://www.googleapis.com https://oauth2.googleapis.com https://graph.microsoft.com https://login.microsoftonline.com",
  'frame-src https://accounts.google.com https://login.microsoftonline.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'marandu-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

export default defineConfig(() => {
  // Caminho base do site. No GitHub Pages do repositório: /MaranduMail/
  const base = process.env.MARANDU_BASE ?? '/';
  return {
    base,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [react(), tailwindcss(), cspPlugin()],
    build: {
      target: 'es2023',
      sourcemap: true,
    },
  };
});
