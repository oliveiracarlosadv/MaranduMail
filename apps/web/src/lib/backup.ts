import { DEFAULT_STYLES, STYLE_KEYS, type StyleProfile } from './style-profiles';
import { saveGroup } from './contact-groups';
import { saveContact, type ContactInput } from './contacts';
import { z } from 'zod';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, db, type MaranduDB } from './db';
import { getProfile } from './profile';
import { getSettings } from './settings';

/**
 * Backup do que existe SÓ neste navegador: configurações, perfil e lista de contas.
 * Não inclui senhas nem tokens (que nunca são gravados) nem as mensagens,
 * que continuam guardadas no provedor (Gmail / Outlook) e voltam na sincronização.
 */
export const BACKUP_FORMAT = 1;

const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']),
  density: z.enum(['comfortable', 'compact']),
  syncIntervalMinutes: z.number().int().min(1).max(60),
  notificationsEnabled: z.boolean(),
  blockRemoteImages: z.boolean(),
  aiProvider: z.enum(['off', 'browser', 'ollama']),
  ollamaUrl: z.string().max(200),
  ollamaModel: z.string().max(200),
  googleClientId: z.string().max(200),
  autoBackup: z.enum(['off', 'daily', 'weekly']),
});

const profileSchema = z.object({
  name: z.string().max(80),
  subtitle: z.string().max(120),
  avatarType: z.enum(['initials', 'icon', 'photo']),
  iconName: z.string().max(40),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  photoDataUrl: z
    .string()
    .regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/)
    .max(2_000_000)
    .optional(),
});

const serverSchema = z.object({
  host: z.string().regex(/^[a-z0-9.-]{1,253}$/i),
  port: z.number().int().min(1).max(65535),
  security: z.enum(['tls', 'starttls']),
  username: z.string().max(320),
});

const accountSchema = z.object({
  id: z.string().min(1).max(200),
  kind: z.enum(['gmail', 'outlook', 'imap', 'pop3']),
  /** Servidores de IMAP/POP3/SMTP. Senha NUNCA entra no backup. */
  servers: z
    .object({
      incoming: serverSchema.extend({ protocol: z.enum(['imap', 'pop3']) }),
      outgoing: serverSchema,
      separateOutgoingPassword: z.boolean().optional(),
    })
    .optional(),
  email: z.string().email(),
  displayName: z.string().max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isDefault: z.boolean(),
});

export const backupSchema = z.object({
  app: z.literal('marandu-mail'),
  format: z.literal(BACKUP_FORMAT),
  exportedAt: z.string(),
  appVersion: z.string(),
  settings: settingsSchema.partial(),
  profile: profileSchema.partial(),
  accounts: z.array(accountSchema).max(50),
  contacts: z
    .array(
      z.object({
        email: z.string().max(320),
        name: z.string().max(120).optional(),
        phone: z.string().max(40).optional(),
        company: z.string().max(120).optional(),
        notes: z.string().max(2000).optional(),
        favorite: z.boolean().optional(),
      }),
    )
    .max(50000)
    .optional(),
  contactGroups: z
    .array(
      z.object({
        name: z.string().max(80),
        emails: z.array(z.string().max(320)).max(500),
      }),
    )
    .max(1000)
    .optional(),
  styleProfiles: z
    .array(
      z.object({
        name: z.string().max(60),
        active: z.boolean(),
        styles: z.record(z.string(), z.record(z.string(), z.unknown())),
      }),
    )
    .max(50)
    .optional(),
});

export type BackupFile = z.infer<typeof backupSchema>;

/** Remove chaves com valor undefined (campos ausentes no arquivo de backup). */
function defined<T extends object>(obj: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000)
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/webp'};base64,${btoa(bin)}`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64 = ''] = dataUrl.split(',');
  const type = /data:([^;]+)/.exec(head ?? '')?.[1] ?? 'image/webp';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export async function createBackup(
  database: MaranduDB = db,
  appVersion = __APP_VERSION__,
): Promise<BackupFile> {
  const s = await getSettings(database);
  const p = await getProfile(database);
  const accounts = await database.accounts.toArray();
  return {
    app: 'marandu-mail',
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    appVersion,
    settings: {
      theme: s.theme,
      density: s.density,
      syncIntervalMinutes: s.syncIntervalMinutes,
      notificationsEnabled: s.notificationsEnabled,
      blockRemoteImages: s.blockRemoteImages,
      aiProvider: s.aiProvider,
      ollamaUrl: s.ollamaUrl,
      ollamaModel: s.ollamaModel,
      googleClientId: s.googleClientId,
      autoBackup: s.autoBackup,
    },
    profile: {
      name: p.name,
      subtitle: p.subtitle,
      avatarType: p.avatarType,
      iconName: p.iconName,
      avatarColor: p.avatarColor,
      ...(p.photo ? { photoDataUrl: await blobToDataUrl(p.photo) } : {}),
    },
    accounts: accounts.map(({ id, kind, email, displayName, color, isDefault, servers }) => ({
      ...(servers
        ? {
            servers: {
              incoming: servers.incoming,
              outgoing: servers.outgoing,
              ...(servers.separateOutgoingPassword ? { separateOutgoingPassword: true } : {}),
            },
          }
        : {}),
      id,
      kind,
      email,
      displayName,
      color,
      isDefault,
    })),
    styleProfiles: (await database.styleProfiles.toArray()).map(({ name, active, styles }) => ({
      name,
      active,
      styles: styles as unknown as Record<string, Record<string, unknown>>,
    })),
    contacts: (await database.contacts.toArray()).map(
      ({ email, name, phone, company, notes, favorite }) => ({
        email,
        name,
        ...(phone ? { phone } : {}),
        ...(company ? { company } : {}),
        ...(notes ? { notes } : {}),
        ...(favorite ? { favorite } : {}),
      }),
    ),
    contactGroups: (await database.contactGroups.toArray()).map(({ name, emails }) => ({
      name,
      emails,
    })),
  };
}

export function backupFileName(date = new Date()): string {
  const d = date.toISOString().slice(0, 16).replace('T', '_').replace(':', 'h');
  return `marandu-backup_${d}.json`;
}

/** Valida e aplica um backup. Contas restauradas precisam de novo login para voltar a sincronizar. */
export async function restoreBackup(json: string, database: MaranduDB = db): Promise<BackupFile> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('O arquivo não é um backup válido do MARANDU MAIL (JSON inválido).');
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('O arquivo não é um backup válido do MARANDU MAIL.');
  }
  const b = parsed.data;
  await database.transaction(
    'rw',
    database.settings,
    database.profile,
    database.accounts,
    async () => {
      const currentSettings = await getSettings(database);
      await database.settings.put({
        ...DEFAULT_SETTINGS,
        ...currentSettings,
        ...defined(b.settings),
        id: 'app',
        updatedAt: Date.now(),
      });
      const { photoDataUrl, ...profile } = b.profile;
      const currentProfile = await getProfile(database);
      const { photo: _old, ...profileBase } = { ...DEFAULT_PROFILE, ...currentProfile };
      await database.profile.put({
        ...profileBase,
        ...defined(profile),
        ...(photoDataUrl ? { photo: dataUrlToBlob(photoDataUrl) } : {}),
        id: 'me',
        updatedAt: Date.now(),
      });
      for (const a of b.accounts) {
        const existing = await database.accounts.get(a.id);
        const { servers, ...rest } = a;
        await database.accounts.put({
          ...rest,
          ...(servers
            ? {
                servers: {
                  incoming: servers.incoming,
                  outgoing: servers.outgoing,
                  ...(servers.separateOutgoingPassword ? { separateOutgoingPassword: true } : {}),
                },
              }
            : {}),
          status: existing?.status ?? 'auth_required',
          createdAt: existing?.createdAt ?? Date.now(),
          ...(existing?.syncCursor ? { syncCursor: existing.syncCursor } : {}),
          ...(existing?.lastSyncAt ? { lastSyncAt: existing.lastSyncAt } : {}),
        });
      }
    },
  );
  if (b.styleProfiles?.length) {
    const now = Date.now();
    await database.styleProfiles.clear();
    for (const p of b.styleProfiles) {
      // Campos que faltarem no arquivo vêm do modelo padrão.
      const styles = Object.fromEntries(
        STYLE_KEYS.map((k) => [k, { ...DEFAULT_STYLES[k], ...(p.styles[k] ?? {}) }]),
      ) as StyleProfile['styles'];
      await database.styleProfiles.add({
        id: crypto.randomUUID(),
        name: p.name,
        active: p.active,
        styles,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  for (const c of b.contacts ?? []) {
    try {
      await saveContact(defined(c) as ContactInput, 'manual', database);
    } catch {
      // contato com e-mail inválido no arquivo: ignorado
    }
  }
  const groups = await database.contactGroups.toArray();
  for (const g of b.contactGroups ?? []) {
    const same = groups.find(
      (x) => x.name.toLocaleLowerCase('pt-BR') === g.name.trim().toLocaleLowerCase('pt-BR'),
    );
    try {
      await saveGroup(g, same?.id, database);
    } catch {
      // grupo vazio ou inválido no arquivo: ignorado
    }
  }
  return b;
}
