import { app, BrowserWindow, net, protocol, shell } from 'electron';
import { ProtocolError } from '@marandu/mail-protocols';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { handleApi } from './api';
import { secretsApi } from './secrets';

/**
 * MARANDU MAIL para computador.
 * A interface é a mesma do app web, servida pelo esquema próprio marandu://app (origem fixa,
 * então o IndexedDB fica guardado entre aberturas). Pedidos para marandu://app/api/… são
 * atendidos aqui, conversando direto com o servidor de e-mail por IMAP, POP3 e SMTP.
 * Nada escuta na rede: sites da internet não conseguem chamar essa ponte.
 */

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'marandu',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      codeCache: true,
    },
  },
]);

const WEB_ROOT = app.isPackaged
  ? path.join(process.resourcesPath, 'web')
  : path.join(__dirname, '..', 'web');

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function serve(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.host !== 'app') return new Response('Não encontrado', { status: 404 });
  if (url.pathname.startsWith('/api/')) {
    if (request.method !== 'POST') return json(405, { error: 'Use POST.' });
    try {
      // Só a própria interface do app pode usar a ponte (nunca uma página externa).
      const origin = request.headers.get('origin');
      if (origin && origin !== 'marandu://app')
        return json(403, { error: 'Origem não permitida.' });
      const body = (await request.json()) as Record<string, unknown>;
      const op = url.pathname.slice(5);
      if (op.startsWith('secret-')) return json(200, await secretsApi(op, body));
      return json(200, await handleApi(op, body));
    } catch (e) {
      const err =
        e instanceof ProtocolError ? e : new ProtocolError('protocol', 'Falha inesperada.');
      // A mensagem de erro nunca inclui a senha.
      return json(err.code === 'auth' ? 401 : err.code === 'not_found' ? 404 : 502, {
        error: err.message,
        code: err.code,
      });
    }
  }
  const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  let file = path.normalize(path.join(WEB_ROOT, rel));
  if (!file.startsWith(WEB_ROOT) || !existsSync(file) || rel === '')
    file = path.join(WEB_ROOT, 'index.html');
  return net.fetch(pathToFileURL(file).toString());
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 500,
    title: 'MARANDU MAIL',
    backgroundColor: '#1a1f17',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  win.webContents.session.setSpellCheckerLanguages(['pt-BR']);
  // Links externos abrem no navegador do sistema.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:|mailto:)/i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  // Limites de navegação: a janela nunca sai do app.
  const external = (url: string) => {
    if (/^(https?:|mailto:)/i.test(url)) void shell.openExternal(url);
  };
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('marandu://app/')) {
      e.preventDefault();
      external(url);
    }
  });
  win.webContents.on('will-redirect', (e, url) => {
    if (!url.startsWith('marandu://app/')) e.preventDefault();
  });
  // Quadros internos (a mensagem aberta) também não navegam para fora: links vão para o navegador.
  win.webContents.on('will-frame-navigate', (e) => {
    if (e.isMainFrame) return;
    const url = e.url;
    if (url === 'about:blank' || url === 'about:srcdoc' || url.startsWith('marandu://app/')) return;
    e.preventDefault();
    external(url);
  });
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  // Sem zoom por gesto (pinça), que deixava a tela fora do lugar.
  void win.webContents.setVisualZoomLevelLimits(1, 1);
  // Se a tela ficar em branco (falha de carregamento ou travamento), o app se recupera sozinho.
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 /* abortado */) {
      setTimeout(() => void win.loadURL('marandu://app/'), 500);
    }
    void url;
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason !== 'clean-exit') setTimeout(() => void win.loadURL('marandu://app/'), 500);
  });
  win.on('unresponsive', () => {
    setTimeout(() => {
      if (!win.isDestroyed()) win.webContents.reload();
    }, 5000);
  });
  void win.loadURL('marandu://app/');
  // Verificação automática (só em desenvolvimento): abre, confere a interface e a ponte, e fecha.
  if (!app.isPackaged && process.env.MARANDU_SMOKE === '1') {
    win.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        void win.webContents
          .executeJavaScript(
            `(async () => ({
              desktop: !!window.maranduDesktop,
              title: document.title,
              text: document.body.innerText.slice(0, 200),
              auto: await fetch('marandu://app/api/autoconfig', { method: 'POST', body: JSON.stringify({ email: 'fulano@uol.com.br' }) }).then((r) => r.json()),
              bad: await fetch('marandu://app/api/test', { method: 'POST', body: JSON.stringify({ account: { incoming: { host: 'x', port: 80, security: 'none' } } }) }).then((r) => r.status),
              cofre: await (async () => {
                const call = (op, body) => fetch('marandu://app/api/' + op, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
                const status = await call('secret-status', {});
                const saved = await call('secret-save', { key: 'smoke:teste', value: 'valor-de-teste' });
                const read = await call('secret-get', { key: 'smoke:teste' });
                await call('secret-delete', { key: 'smoke:teste' });
                const after = await call('secret-get', { key: 'smoke:teste' });
                return { status, saved, ok: read.value === 'valor-de-teste', apagado: after.value === null };
              })(),
            }))()`,
          )
          .then(async (r: unknown) => {
            console.warn('SMOKE ' + JSON.stringify(r));
            const shot = process.env.MARANDU_SMOKE_SHOT;
            if (shot) {
              await win.loadURL(process.env.MARANDU_SMOKE_URL ?? 'marandu://app/contas');
              await new Promise((ok) => setTimeout(ok, 2000));
              await win.webContents.executeJavaScript(
                `(() => { [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Pular apresentação'))?.click(); })()`,
              );
              await new Promise((ok) => setTimeout(ok, 800));
              await win.webContents.executeJavaScript(
                `(() => { const i = document.getElementById('mail-email'); if (!i) return; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'fulano@uol.com.br'); i.dispatchEvent(new Event('input', { bubbles: true })); [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Configurar automaticamente'))?.click(); })()`,
              );
              await new Promise((ok) => setTimeout(ok, 2500));
              const { writeFileSync } = await import('node:fs');
              writeFileSync(shot, (await win.webContents.capturePage()).toPNG());
            }
          })
          .catch((e: unknown) => console.warn('SMOKE-ERRO ' + String(e)))
          .finally(() => app.quit());
      }, 2500);
    });
  }
}

// Em desenvolvimento, a verificação automática usa um perfil separado (não mexe no app do usuário).
if (!app.isPackaged && process.env.MARANDU_SMOKE === '1') {
  app.setPath('userData', path.join(app.getPath('temp'), 'marandu-smoke'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) {
      if (w.isMinimized()) w.restore();
      w.focus();
    }
  });
  void app.whenReady().then(() => {
    protocol.handle('marandu', serve);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
