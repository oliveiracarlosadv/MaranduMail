# Configuração

## No app (Configurações)

| Seção               | O que faz                                                           | Onde fica salvo                                                                                           |
| ------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Perfil              | Nome, descrição, iniciais / ícone + cor / foto (reduzida a 256 px)  | IndexedDB (`profile`)                                                                                     |
| Aparência           | Tema (sistema, claro, escuro) e densidade da lista                  | IndexedDB (`settings`); o tema também em `localStorage` (`marandu-theme`) para evitar o “piscar” ao abrir |
| Sincronização       | Intervalo de verificação, padrão **3 min** (1 a 60)                 | IndexedDB                                                                                                 |
| Notificações        | Ativa avisos de e-mail novo (pede permissão ao navegador) e testa   | IndexedDB                                                                                                 |
| IA de escrita       | Desativada, IA do navegador (Chrome) ou Ollama (endereço e modelo)  | IndexedDB                                                                                                 |
| Backup e pastas     | Pasta para backups e documentos (Chrome/Edge), backup e restauração | IndexedDB (`folderHandles`)                                                                               |
| Instalar o app      | Botão ou passo a passo                                              | —                                                                                                         |
| Privacidade e dados | Apaga tudo deste navegador                                          | —                                                                                                         |
| Sobre               | App, objetivo, criador, rever a apresentação                        | —                                                                                                         |

## Variáveis de build

Ver [.env.example](../.env.example).

| Variável                                            | Uso                                                             |
| --------------------------------------------------- | --------------------------------------------------------------- |
| `MARANDU_BASE`                                      | Caminho base do site (`/` ou `/MaranduMail/`)                   |
| `VITE_GOOGLE_CLIENT_ID`, `VITE_MICROSOFT_CLIENT_ID` | **FUTURA IMPLEMENTAÇÃO** (Etapa 2). IDs públicos dos apps OAuth |

## Ollama (IA local)

1. Instale o Ollama e baixe um modelo: `ollama pull llama3.2`.
2. Permita a origem do app, por exemplo no macOS:
   ```bash
   launchctl setenv OLLAMA_ORIGINS "https://oliveiracarlosadv.github.io"
   ```
   Depois reinicie o Ollama. Em desenvolvimento local (`http://localhost:5173`) normalmente não é preciso.
3. Em Configurações → IA de escrita → Ollama → “Buscar modelos”.

Apenas endereços `http://localhost` e `http://127.0.0.1` são aceitos (porta padrão 11434 liberada na CSP).
