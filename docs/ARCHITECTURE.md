# Arquitetura

## Visão geral

```
Navegador (PWA)
 ├─ apps/web ─ React + React Router + Tailwind + @marandu/ui
 │   ├─ Telas: Caixa de entrada, Painel, Contas, Configurações, Manual, Apresentação
 │   ├─ SyncProvider ── createSyncScheduler (3 min) ── syncAllAccounts
 │   ├─ Dexie (IndexedDB): settings, profile, accounts, folders, messages, folderHandles
 │   └─ Service Worker (Workbox): app disponível offline
 ├─ @marandu/email-core ─ EMAIL PROVIDER ADAPTER, modelos, erros, agendador
 ├─ @marandu/email-html ─ sanitização do HTML recebido
 └─ (Etapa 2) provider-gmail / provider-outlook ── APIs oficiais via HTTPS
```

Não existe servidor do MARANDU MAIL. O site é estático (GitHub Pages ou qualquer hospedagem de arquivos) e conversa diretamente com `gmail.googleapis.com` e `graph.microsoft.com`.

## Por que sem servidor

Decisão do fundador ([ADR 0002](decisions/0002-web-app-sem-servidor.md)): mesmo modelo dos demais apps da Lex Tecnologias, gratuito, sem custo de hospedagem e com dados no aparelho. Consequências: sem IMAP/SMTP, sem verificação com o app fechado, sem agendamento de envio executado pelo app fechado.

## EMAIL PROVIDER ADAPTER

Interface única (`packages/email-core/src/adapter.ts`) que cada provedor implementa: `listFolders`, `syncDelta(cursor)`, `getMessage`, `modifyFlags`, `moveToRole`. Pastas são normalizadas em papéis (`inbox`, `sent`, `drafts`, `archive`, `spam`, `trash`, `starred`, `custom`) para a caixa unificada. Erros padronizados em `EmailProviderError` (`auth_required`, `rate_limited`…). Detalhes em [API.md](API.md).

## Sincronização

- `createSyncScheduler`: primeira rodada ao abrir; depois a cada N minutos (padrão 3); nunca sobrepõe rodadas; sem internet, pula; após falhas, backoff exponencial (até 30 min); expõe `nextRunAt` para a barra de contagem.
- Gatilhos extras: botão “Sincronizar agora”, retorno da conexão, retorno à janela (se a última rodada tiver mais de 1 min).
- `syncAccount`: busca pastas e delta incremental, aplica no IndexedDB numa transação, guarda o cursor, marca a conta como `auth_required` ou `error` quando falha, e devolve os e-mails novos não lidos da caixa de entrada (exceto na primeira sincronização) para notificação.

## Pacotes

| Pacote                | Responsabilidade                                           |
| --------------------- | ---------------------------------------------------------- |
| `@marandu/shared`     | `Result`, constantes de tempo e limites de intervalo       |
| `@marandu/email-core` | Modelos, adaptador, erros, agendador                       |
| `@marandu/email-html` | `sanitizeIncomingHtml` (DOMPurify)                         |
| `@marandu/ui`         | Botão, campo, rótulo, cartão, selo, interruptor, separador |
| `@marandu/web`        | Aplicativo                                                 |

Os pacotes exportam o código TypeScript diretamente (`exports: ./src/index.ts`); o Vite compila tudo no build do app.

## Tecnologias e versões

React 19.3, TypeScript 6.0 (o 7.0 ainda não é suportado pelo typescript-eslint), Vite 8, Tailwind 4.3, Dexie 4.4, vite-plugin-pwa 2.0, Zod 4, DOMPurify 3.5, Vitest 5, Playwright 1.66, pnpm 12.
