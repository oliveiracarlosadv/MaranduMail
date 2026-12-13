import { EmailProviderError } from '@marandu/email-core';

/**
 * Entrada com o Google pelo Google Identity Services (página oficial do Google).
 * O MARANDU MAIL nunca vê a senha. O token de acesso fica só na memória e vale cerca de 1 hora.
 */

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
].join(' ');

const GIS_URL = 'https://accounts.google.com/gsi/client';

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string; login_hint?: string }): void;
}

interface GoogleOAuth2 {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    login_hint?: string;
    include_granted_scopes?: boolean;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type?: string; message?: string }) => void;
  }): TokenClient;
  revoke(token: string, done?: () => void): void;
  hasGrantedAllScopes(r: TokenResponse, ...scopes: string[]): boolean;
}

function oauth2(): GoogleOAuth2 | undefined {
  return (globalThis as { google?: { accounts?: { oauth2?: GoogleOAuth2 } } }).google?.accounts
    ?.oauth2;
}

let loading: Promise<void> | null = null;

/** Carrega o script do Google com antecedência (o pedido de entrada precisa sair direto do clique). */
export function prepareGoogle(): Promise<void> {
  if (oauth2()) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GIS_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(
        new EmailProviderError(
          'network',
          'Não foi possível carregar a entrada do Google. Verifique a internet.',
        ),
      );
    };
    document.head.append(s);
  });
  return loading;
}

export function googleReady(): boolean {
  return oauth2() !== undefined;
}

export interface GoogleToken {
  accessToken: string;
  expiresAt: number;
}

/**
 * Abre a janela do Google para entrar e autorizar o acesso ao Gmail.
 * Chame DIRETO no clique do usuário (senão o navegador bloqueia a janela).
 */
export function requestGoogleToken(
  clientId: string,
  options: { loginHint?: string; selectAccount?: boolean } = {},
): Promise<GoogleToken> {
  const api = oauth2();
  if (!api) {
    return Promise.reject(
      new EmailProviderError(
        'network',
        'A entrada do Google ainda está carregando. Tente de novo em instantes.',
      ),
    );
  }
  return new Promise((resolve, reject) => {
    const client = api.initTokenClient({
      client_id: clientId,
      scope: GMAIL_SCOPES,
      include_granted_scopes: true,
      ...(options.loginHint ? { login_hint: options.loginHint } : {}),
      callback: (r) => {
        if (r.error || !r.access_token) {
          reject(
            new EmailProviderError(
              'auth_required',
              describeGoogleError(r.error, r.error_description),
            ),
          );
          return;
        }
        if (!api.hasGrantedAllScopes(r, ...GMAIL_SCOPES.split(' '))) {
          reject(
            new EmailProviderError(
              'auth_required',
              'É preciso marcar todas as permissões pedidas (ler, organizar e enviar e-mails) para o MARANDU MAIL funcionar.',
            ),
          );
          return;
        }
        resolve({
          accessToken: r.access_token,
          expiresAt: Date.now() + (Number(r.expires_in) || 3600) * 1000,
        });
      },
      error_callback: (e) => {
        reject(
          new EmailProviderError(
            'auth_required',
            e.type === 'popup_closed'
              ? 'A janela do Google foi fechada antes de terminar.'
              : e.type === 'popup_failed_to_open'
                ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.'
                : 'Não foi possível entrar com o Google.',
          ),
        );
      },
    });
    client.requestAccessToken({ prompt: options.selectAccount ? 'select_account' : '' });
  });
}

function describeGoogleError(code?: string, description?: string): string {
  if (code === 'access_denied') return 'Você não autorizou o acesso ao Gmail.';
  if (code === 'invalid_client' || code === 'unauthorized_client')
    return 'O ID do cliente do Google está errado ou não aceita este endereço. Confira em Configurações → Contas do Google.';
  return description || 'Não foi possível entrar com o Google.';
}

/** Revoga o acesso concedido (ao remover a conta). */
export function revokeGoogleToken(token: string): void {
  oauth2()?.revoke(token);
}
