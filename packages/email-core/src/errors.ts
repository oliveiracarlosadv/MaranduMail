export type EmailErrorCode =
  | 'auth_required'
  | 'auth_revoked'
  | 'rate_limited'
  | 'network'
  | 'not_found'
  | 'conflict'
  | 'provider';

/** Erro padronizado lançado por todos os adaptadores. Nunca carrega tokens. */
export class EmailProviderError extends Error {
  readonly code: EmailErrorCode;
  readonly retryAfterMs: number | undefined;
  readonly status: number | undefined;

  constructor(
    code: EmailErrorCode,
    message: string,
    options: { status?: number; retryAfterMs?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'EmailProviderError';
    this.code = code;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
  }

  get retryable(): boolean {
    return this.code === 'rate_limited' || this.code === 'network';
  }
}

export function isEmailProviderError(e: unknown): e is EmailProviderError {
  return e instanceof EmailProviderError;
}
