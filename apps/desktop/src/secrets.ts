import { ProtocolError } from '@marandu/mail-protocols';
import { app, safeStorage } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';

/**
 * Senhas guardadas CRIPTOGRAFADAS pelo cofre do sistema operacional (Electron safeStorage:
 * Keychain no macOS, DPAPI no Windows, chaveiro do Linux). O arquivo só guarda o texto
 * cifrado, que só este usuário, neste computador, consegue abrir. Nunca vai para o backup.
 */
const KEY = /^[a-z0-9:@._+-]{1,254}$/i;
const file = () => path.join(app.getPath('userData'), 'senhas-cifradas.json');

let queue: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
};

async function load(): Promise<Record<string, string>> {
  try {
    const data: unknown = JSON.parse(await fs.readFile(file(), 'utf8'));
    return data && typeof data === 'object' ? (data as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function save(map: Record<string, string>): Promise<void> {
  const tmp = `${file()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(map), { mode: 0o600 });
  await fs.rename(tmp, file());
}

/** O cofre do sistema está disponível e é criptografia de verdade? */
export function vaultAvailable(): boolean {
  if (!safeStorage.isEncryptionAvailable()) return false;
  // No Linux sem chaveiro, o Electron cai num modo "texto básico" (sem proteção real): recusamos.
  const backend = (
    safeStorage as unknown as { getSelectedStorageBackend?: () => string }
  ).getSelectedStorageBackend?.();
  return !(process.platform === 'linux' && backend === 'basic_text');
}

export function secretsApi(op: string, body: { key?: unknown; value?: unknown }): Promise<unknown> {
  if (op === 'secret-status') return Promise.resolve({ available: vaultAvailable() });
  const key = typeof body.key === 'string' && KEY.test(body.key) ? body.key : null;
  if (!key) return Promise.reject(new ProtocolError('protocol', 'Chave inválida.'));
  return serial(async () => {
    const map = await load();
    switch (op) {
      case 'secret-save': {
        if (typeof body.value !== 'string' || !body.value || body.value.length > 8192)
          throw new ProtocolError('protocol', 'Senha inválida.');
        if (!vaultAvailable()) return { stored: false };
        map[key] = safeStorage.encryptString(body.value).toString('base64');
        await save(map);
        return { stored: true };
      }
      case 'secret-get': {
        const v = map[key];
        if (!v || !vaultAvailable()) return { value: null };
        try {
          return { value: safeStorage.decryptString(Buffer.from(v, 'base64')) };
        } catch {
          // Cofre trocado ou arquivo copiado de outro computador: descarta.
          delete map[key];
          await save(map);
          return { value: null };
        }
      }
      case 'secret-delete': {
        if (key in map) {
          delete map[key];
          await save(map);
        }
        return { ok: true };
      }
      default:
        throw new ProtocolError('not_found', 'Operação desconhecida.');
    }
  });
}
