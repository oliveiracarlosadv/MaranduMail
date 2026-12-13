import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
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
  "worker-src 'self'",
  "manifest-src 'self'",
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
    plugins: [
      react(),
      tailwindcss(),
      cspPlugin(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'theme-init.js', 'icons/*.png'],
        manifest: {
          id: base,
          name: 'MARANDU MAIL',
          short_name: 'Marandu',
          description: 'Seu e-mail. Suas contas. Uma única experiência.',
          lang: 'pt-BR',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#FBFBFA',
          theme_color: '#374D29',
          categories: ['productivity', 'utilities'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
          navigateFallback: `${base}index.html`,
          cleanupOutdatedCaches: true,
          // Respostas das APIs de e-mail nunca vão para o cache do Service Worker:
          // os dados ficam no IndexedDB, sob controle do app.
          runtimeCaching: [],
        },
        devOptions: { enabled: false },
      }),
    ],
    build: {
      target: 'es2023',
      sourcemap: true,
    },
  };
});
