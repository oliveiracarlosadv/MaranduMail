# Interfaces internas

O MARANDU MAIL não tem API HTTP própria (não há servidor). Este documento descreve os contratos internos e as APIs externas usadas.

## EmailProviderAdapter (`@marandu/email-core`)

```ts
interface EmailProviderAdapter {
  readonly kind: 'gmail' | 'outlook';
  readonly capabilities: { nativeScheduledSend: boolean; multiLabel: boolean; threads: boolean };
  listFolders(): Promise<Folder[]>;
  syncDelta(cursor: string | null): Promise<SyncDelta>; // { upserted, removed, cursor, fullResync }
  getMessage(id: string): Promise<MessageDetail>; // body.html NÃO sanitizado
  modifyFlags(ids: string[], change: { unread?: boolean; starred?: boolean }): Promise<void>;
  moveToRole(ids: string[], role: 'archive' | 'trash' | 'spam' | 'inbox'): Promise<void>;
}
```

Erros: `EmailProviderError(code, message, { status, retryAfterMs })`, com `code` em `auth_required | auth_revoked | rate_limited | network | not_found | conflict | provider`.

Envio, rascunhos e anexos serão adicionados à interface na Etapa 5 (**FUTURA IMPLEMENTAÇÃO**).

## createSyncScheduler

```ts
createSyncScheduler({ run, intervalMinutes = 3, isOnline, onError, onSchedule }): {
  start(); stop(); trigger(reason); setInterval(min); running; intervalMs; nextRunAt;
}
```

## sanitizeIncomingHtml (`@marandu/email-html`)

```ts
sanitizeIncomingHtml(html, { allowRemoteImages = false, inlineImages = {} }) => { html, blockedRemoteImages }
```

## APIs externas

| Serviço                                                     | Uso                   | Situação                  |
| ----------------------------------------------------------- | --------------------- | ------------------------- |
| Gmail API (`gmail.googleapis.com`)                          | Contas Google         | FUTURA IMPLEMENTAÇÃO      |
| Microsoft Graph (`graph.microsoft.com`)                     | Contas Microsoft      | FUTURA IMPLEMENTAÇÃO      |
| Ollama (`http://localhost:11434/api/tags`, `/api/generate`) | IA local              | Em uso (teste de revisão) |
| Prompt API do Chrome (`LanguageModel`)                      | IA local do navegador | Em uso (teste de revisão) |
