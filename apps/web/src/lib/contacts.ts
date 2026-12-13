import type { EmailAddress } from '@marandu/email-core';
import { db, type ContactRecord, type MaranduDB } from './db';

const EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

export function isEmail(v: string): boolean {
  return EMAIL.test(v.trim());
}

const clip = (v: string | undefined, n: number) =>
  (v ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, n);

export interface ContactInput {
  email: string;
  name?: string;
  phone?: string;
  company?: string;
  notes?: string;
  favorite?: boolean;
}

/** Salva (ou atualiza) um contato. Devolve o contato salvo. */
export async function saveContact(
  input: ContactInput,
  source: ContactRecord['source'] = 'manual',
  database: MaranduDB = db,
): Promise<ContactRecord> {
  const email = input.email.trim().toLowerCase();
  if (!isEmail(email)) throw new Error('E-mail inválido.');
  const existing = await database.contacts.get(email);
  const now = Date.now();
  const rec: ContactRecord = {
    id: email,
    email,
    name: clip(input.name, 120) || existing?.name || '',
    source: existing?.source ?? source,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const phone = input.phone !== undefined ? clip(input.phone, 40) : existing?.phone;
  const company = input.company !== undefined ? clip(input.company, 120) : existing?.company;
  const notes = input.notes !== undefined ? input.notes.trim().slice(0, 2000) : existing?.notes;
  const favorite = input.favorite ?? existing?.favorite;
  if (phone) rec.phone = phone;
  if (company) rec.company = company;
  if (notes) rec.notes = notes;
  if (favorite) rec.favorite = true;
  await database.contacts.put(rec);
  return rec;
}

/** Muda o e-mail de um contato (apaga o antigo e grava o novo). */
export async function renameContact(oldEmail: string, input: ContactInput): Promise<ContactRecord> {
  const old = await db.contacts.get(oldEmail);
  const rec = await saveContact({ ...input }, old?.source ?? 'manual');
  if (old && old.id !== rec.id) await db.contacts.delete(old.id);
  return rec;
}

export async function deleteContact(email: string): Promise<void> {
  await db.contacts.delete(email.trim().toLowerCase());
}

/**
 * Cria contatos a partir das mensagens já baixadas (remetentes e destinatários),
 * sem mexer nos contatos que você já editou. Ignora os seus próprios endereços e "no-reply".
 */
export async function contactsFromMessages(database: MaranduDB = db): Promise<number> {
  const mine = new Set((await database.accounts.toArray()).map((a) => a.email.toLowerCase()));
  const seen = new Map<string, string>();
  await database.messages.each((m) => {
    for (const a of [m.from, ...m.to, ...m.cc] as EmailAddress[]) {
      const email = a?.address?.trim().toLowerCase();
      if (!email || mine.has(email) || !isEmail(email)) continue;
      if (/(^|[.\-_])(no-?reply|nao-?responda|mailer-daemon|postmaster)/i.test(email)) continue;
      if (!seen.has(email) || (!seen.get(email) && a.name)) seen.set(email, a.name ?? '');
    }
  });
  let added = 0;
  for (const [email, name] of seen) {
    if (await database.contacts.get(email)) continue;
    await saveContact({ email, name }, 'mensagens', database);
    added++;
  }
  return added;
}

export function formatContact(c: Pick<ContactRecord, 'name' | 'email'>): string {
  return c.name ? `${c.name} <${c.email}>` : c.email;
}

// ---------- vCard (.vcf), o formato do Google Contatos, Outlook e celulares ----------

function unfold(text: string): string[] {
  return text
    .replace(/\r\n|\r/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n');
}

function vUnescape(v: string): string {
  return v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
}

function decodeQP(v: string, charset: string): string {
  const bytes: number[] = [];
  const s = v.replace(/=\n/g, '');
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(s.charCodeAt(i));
  }
  try {
    return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder().decode(new Uint8Array(bytes));
  }
}

/** Lê um arquivo .vcf (um ou vários contatos). Contatos sem e-mail são ignorados. */
export function parseVCard(text: string): ContactInput[] {
  const out: ContactInput[] = [];
  let cur: {
    name?: string;
    n?: string;
    emails: string[];
    phone?: string;
    company?: string;
    notes?: string;
  } | null = null;
  for (const line of unfold(text)) {
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const head = line.slice(0, idx);
    let value = line.slice(idx + 1);
    const [rawKey = '', ...params] = head.split(';');
    const key = rawKey.replace(/^item\d+\./i, '').toUpperCase();
    if (key === 'BEGIN' && value.toUpperCase() === 'VCARD') {
      cur = { emails: [] };
      continue;
    }
    if (!cur) continue;
    if (key === 'END') {
      const name = cur.name || cur.n || '';
      for (const email of cur.emails) {
        if (!isEmail(email)) continue;
        out.push({
          email,
          name,
          ...(cur.phone ? { phone: cur.phone } : {}),
          ...(cur.company ? { company: cur.company } : {}),
          ...(cur.notes ? { notes: cur.notes } : {}),
        });
      }
      cur = null;
      continue;
    }
    const p = params.join(';').toUpperCase();
    if (/ENCODING=QUOTED-PRINTABLE/.test(p)) {
      const cs = /CHARSET=([\w-]+)/.exec(p)?.[1] ?? 'utf-8';
      value = decodeQP(value, cs);
    }
    value = vUnescape(value).trim();
    if (key === 'FN') cur.name = value;
    else if (key === 'N' && !cur.n) {
      const [last = '', first = '', middle = ''] = value.split(';');
      cur.n = [first, middle, last].filter(Boolean).join(' ');
    } else if (key === 'EMAIL') cur.emails.push(value.toLowerCase());
    else if (key === 'TEL' && !cur.phone) cur.phone = value;
    else if (key === 'ORG' && !cur.company)
      cur.company = value.split(';').filter(Boolean).join(' - ');
    else if (key === 'NOTE') cur.notes = value;
  }
  return out;
}

function vEscape(v: string): string {
  return v
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
}

/** Gera um arquivo .vcf (vCard 3.0) com os contatos. */
export function toVCard(contacts: ContactRecord[]): string {
  return contacts
    .map((c) =>
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${vEscape(c.name || c.email)}`,
        `N:${vEscape(c.name || '')};;;;`,
        `EMAIL;TYPE=INTERNET:${c.email}`,
        ...(c.phone ? [`TEL:${vEscape(c.phone)}`] : []),
        ...(c.company ? [`ORG:${vEscape(c.company)}`] : []),
        ...(c.notes ? [`NOTE:${vEscape(c.notes)}`] : []),
        'END:VCARD',
      ].join('\r\n'),
    )
    .join('\r\n')
    .concat('\r\n');
}

export async function importVCard(text: string): Promise<{ added: number; updated: number }> {
  let added = 0;
  let updated = 0;
  for (const c of parseVCard(text)) {
    const had = await db.contacts.get(c.email);
    await saveContact(c, 'vcard');
    if (had) updated++;
    else added++;
  }
  return { added, updated };
}
