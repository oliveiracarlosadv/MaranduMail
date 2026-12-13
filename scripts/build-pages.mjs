// Monta o site do GitHub Pages em _site/:
//   /MaranduMail/        → portal (site/)
//   /MaranduMail/app/    → aplicativo (apps/web)
// Uso: node scripts/build-pages.mjs   (ou pnpm build:pages)
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, '_site');
const base = process.env.MARANDU_PAGES_BASE ?? '/MaranduMail/';

execSync('pnpm --filter @marandu/web build', {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, MARANDU_BASE: `${base}app/` },
});

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'img'), { recursive: true });
cpSync(join(root, 'site'), out, { recursive: true });

const icons = join(root, 'apps', 'web', 'public', 'icons');
cpSync(join(icons, 'icon-192.png'), join(out, 'img', 'icone-192.png'));
cpSync(join(icons, 'icon-512.png'), join(out, 'img', 'icone-512.png'));
cpSync(join(root, 'apps', 'web', 'public', 'favicon.svg'), join(out, 'img', 'favicon.svg'));
cpSync(join(root, 'docs', 'images', 'painel.png'), join(out, 'img', 'painel.png'));

cpSync(join(root, 'apps', 'web', 'dist'), join(out, 'app'), { recursive: true });
// O GitHub Pages usa só o 404.html da raiz: ele abre o app, que trata os links diretos (/app/configuracoes…).
cpSync(join(out, 'app', 'index.html'), join(out, '404.html'));
console.log(`Site montado em ${out} (base ${base})`);
