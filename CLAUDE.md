# CLAUDE.md — instruções para o Claude Code neste repositório

## O projeto

Portal (`site/`, HTML/CSS estático) em `/MaranduMail/` e app em `/MaranduMail/app/`.

MARANDU MAIL: cliente de e-mail **web app sem servidor** (site estático no GitHub Pages; dados no IndexedDB do navegador). Provedores: Gmail (API) e Outlook/Microsoft 365 (Graph) com OAuth no navegador. Não há backend, banco de servidor nem IMAP/SMTP (o navegador não abre essas conexões). Textos e documentação em português do Brasil.

## Comandos

- `pnpm dev` — app em desenvolvimento
- `pnpm check` — lint + tipagem + testes unitários + build (rode antes de concluir qualquer tarefa)
- `pnpm build:pages` — monta `_site/` (portal `site/` na raiz + app em `/app/`), como no GitHub Pages
- `pnpm test:e2e` — Playwright no `_site/` (rode `pnpm build:pages` antes)
- `node scripts/generate-icons.mjs` — regenera os PNG dos ícones a partir dos SVG

## Regras

- Ver `.claude/rules/` (segurança, interface, documentação).
- Nada de funcionalidade simulada nem botão sem ação; o que não existe é marcado como FUTURA IMPLEMENTAÇÃO.
- Tokens só em memória (dentro dos adaptadores). Nunca em localStorage, IndexedDB, backup ou logs.
- Todo HTML de mensagem passa por `@marandu/email-html` e é exibido em iframe com sandbox.
- O app sempre abre na caixa de entrada; sincronização padrão a cada 3 minutos.
- A cada mudança: testes, `CHANGELOG.md`, manual (`docs/MANUAL-DO-USUARIO.md` **e** `apps/web/src/pages/ManualPage.tsx`) e README sincronizados com o estado real.
