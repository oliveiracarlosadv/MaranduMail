# Desenvolvimento

## Comandos

| Comando                           | O que faz                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                        | App em desenvolvimento (http://localhost:5173)                                                                                 |
| `pnpm build`                      | Build de produção em `apps/web/dist`                                                                                           |
| `pnpm lint`                       | ESLint                                                                                                                         |
| `pnpm typecheck`                  | TypeScript em todos os pacotes                                                                                                 |
| `pnpm test`                       | Vitest (pacotes + app)                                                                                                         |
| `pnpm build:pages`                | Monta o site do GitHub Pages em `_site/` (portal + app em `/app/`)                                                             |
| `pnpm test:e2e`                   | Playwright no site montado (portal e app, computador e celular). Antes: `npx playwright install chromium` e `pnpm build:pages` |
| `pnpm check`                      | lint + tipagem + testes + build                                                                                                |
| `pnpm format`                     | Prettier                                                                                                                       |
| `node scripts/generate-icons.mjs` | Gera os PNG dos ícones a partir dos SVG                                                                                        |

## Testes

- Unitários e de componentes em `*.test.ts(x)` ao lado do código. IndexedDB simulado com `fake-indexeddb`.
- Ponta a ponta em `tests/e2e/`, incluindo CSP sem erros de console, persistência após recarregar, backup e uso offline.

## Convenções

Ver [CONTRIBUTING.md](../CONTRIBUTING.md) e `.claude/rules/`.
