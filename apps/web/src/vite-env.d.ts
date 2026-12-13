/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** ID do cliente OAuth do Google definido na publicação (variável GOOGLE_CLIENT_ID do GitHub). */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
