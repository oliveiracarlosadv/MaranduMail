/** Recursos do app de computador (Electron). No navegador comum, `desktop` é undefined. */
export interface DesktopBridge {
  apiBase: string;
  platform: string;
}

export const desktop: DesktopBridge | undefined = (globalThis as { maranduDesktop?: DesktopBridge })
  .maranduDesktop;

export const isDesktop = (): boolean => desktop !== undefined;

export const RELEASES_URL = 'https://github.com/oliveiracarlosadv/MaranduMail/releases/latest';

export class DesktopApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

/** Chama a ponte interna do app de computador. */
export async function desktopApi<T>(op: string, body: unknown): Promise<T> {
  if (!desktop) throw new DesktopApiError('Disponível só no app de computador.', 'unsupported');
  let res: Response;
  try {
    res = await fetch(`${desktop.apiBase}/${op}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new DesktopApiError('Falha na comunicação interna do app.', 'network');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok)
    throw new DesktopApiError(data.error ?? 'Falha na operação.', data.code ?? 'protocol');
  return data as T;
}
