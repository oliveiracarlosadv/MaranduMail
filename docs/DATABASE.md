# Dados locais (IndexedDB)

Não há banco de dados em servidor. Tudo fica no IndexedDB do navegador, banco `marandu-mail`, gerenciado com Dexie (`apps/web/src/lib/db.ts`).

| Tabela          | Chave              | Índices                                                       | Conteúdo                                                                              |
| --------------- | ------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `settings`      | `id` (`'app'`)     | —                                                             | Tema, densidade, intervalo de sincronização, notificações, IA, apresentação concluída |
| `profile`       | `id` (`'me'`)      | —                                                             | Nome, descrição, tipo de avatar, ícone, cor, foto (Blob 256×256)                      |
| `accounts`      | `id`               | `kind`, `email`                                               | Conta, cor, padrão, estado, último erro, cursor de sincronização. **Sem tokens.**     |
| `folders`       | `key` (`conta:id`) | `accountId`, `role`                                           | Pastas/marcadores com papel padronizado                                               |
| `messages`      | `key` (`conta:id`) | `accountId`, `receivedAt`, `*roles`, `[accountId+receivedAt]` | Resumo das mensagens sincronizadas                                                    |
| `folderHandles` | `id` (`'backup'`)  | —                                                             | Referência à pasta escolhida para backups (File System Access API)                    |

## Backup

Arquivo JSON (`marandu-backup_AAAA-MM-DD_HHhMM.json`), formato 1, validado com Zod na restauração. Contém configurações, perfil (foto em data URL) e lista de contas. Não contém tokens, cursores, mensagens nem a referência da pasta. Contas restauradas ficam como “Entrar novamente”.

## Apagar

Configurações → Privacidade e dados → “Apagar todos os dados deste navegador” remove o banco, os caches e o Service Worker.

## Migrações

Novas versões do esquema usam `this.version(n).stores(...)` do Dexie, com `upgrade()` quando houver transformação de dados.
