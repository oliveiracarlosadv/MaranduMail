import { contextBridge } from 'electron';

/** Informa à interface que ela está rodando no app de computador (com IMAP/POP3/SMTP). */
contextBridge.exposeInMainWorld('maranduDesktop', {
  apiBase: 'marandu://app/api',
  platform: process.platform,
});
