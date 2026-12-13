import { formatContact, isEmail } from './contacts';
import { db, type ContactGroupRecord, type ContactRecord, type MaranduDB } from './db';

export const MAX_GROUP_MEMBERS = 500;

export interface GroupInput {
  name: string;
  emails: string[];
}

/** Limpa a lista: minúsculas, só e-mails válidos, sem repetição. */
export function normalizeEmails(emails: string[]): string[] {
  return [...new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => isEmail(e)))];
}

/** Separa e-mails digitados ou colados (vírgula, ponto e vírgula, espaço ou quebra de linha; aceita "Nome <email>"). */
export function parseEmailList(text: string): string[] {
  return normalizeEmails(text.match(/[^\s<>"',;:]+@[^\s<>"',;:]+\.[^\s<>"',;:]+/g) ?? []);
}

/** Cria um grupo (sem id) ou atualiza o grupo existente (com id). */
export async function saveGroup(
  input: GroupInput,
  id?: string,
  database: MaranduDB = db,
): Promise<ContactGroupRecord> {
  const name = input.name
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 80);
  if (!name) throw new Error('Dê um nome ao grupo.');
  const emails = normalizeEmails(input.emails);
  if (!emails.length) throw new Error('Escolha pelo menos um contato ou digite um e-mail.');
  if (emails.length > MAX_GROUP_MEMBERS)
    throw new Error(`Um grupo pode ter no máximo ${MAX_GROUP_MEMBERS} e-mails.`);
  const others = (await database.contactGroups.toArray()).filter((g) => g.id !== id);
  if (others.some((g) => g.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR')))
    throw new Error('Já existe um grupo com esse nome.');
  const old = id ? await database.contactGroups.get(id) : undefined;
  const now = Date.now();
  const rec: ContactGroupRecord = {
    id: old?.id ?? crypto.randomUUID(),
    name,
    emails,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  };
  await database.contactGroups.put(rec);
  return rec;
}

export async function deleteGroup(id: string, database: MaranduDB = db): Promise<void> {
  await database.contactGroups.delete(id);
}

/** Texto para o campo Para/Cco: "Nome <email>, ..." usando o nome salvo nos contatos. */
export function groupRecipients(
  group: Pick<ContactGroupRecord, 'emails'>,
  contacts: Pick<ContactRecord, 'email' | 'name'>[],
): string {
  const byEmail = new Map(contacts.map((c) => [c.email.toLowerCase(), c]));
  return group.emails
    .map((e) => formatContact(byEmail.get(e) ?? { email: e, name: '' }))
    .join(', ');
}
