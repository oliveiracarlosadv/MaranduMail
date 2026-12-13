import type { EmailAddress } from '@marandu/email-core';

/** Separa uma lista de endereços ("Nome" <a@b>, c@d) respeitando vírgulas entre aspas. */
export function parseAddressList(header: string | undefined): EmailAddress[] {
  if (!header) return [];
  const parts: string[] = [];
  let cur = '';
  let quoted = false;
  let angle = false;
  for (const ch of header) {
    if (ch === '"') quoted = !quoted;
    else if (ch === '<' && !quoted) angle = true;
    else if (ch === '>' && !quoted) angle = false;
    if ((ch === ',' || ch === ';') && !quoted && !angle) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => parseAddress(p)).filter((a): a is EmailAddress => a !== null);
}

export function parseAddress(raw: string): EmailAddress | null {
  const s = raw.trim();
  if (!s) return null;
  const m = /^(.*)<([^>]+)>\s*$/.exec(s);
  if (m) {
    const name = (m[1] ?? '')
      .trim()
      .replace(/^"(.*)"$/, '$1')
      .replace(/\\"/g, '"')
      .trim();
    const address = (m[2] ?? '').trim();
    return name ? { name, address } : { address };
  }
  return { address: s.replace(/^"(.*)"$/, '$1') };
}

const SIMPLE_EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

export function isValidEmail(address: string): boolean {
  return SIMPLE_EMAIL.test(address.trim());
}

/** Lê o que o usuário digitou no campo Para/Cc/Cco. Retorna os endereços e os inválidos. */
export function parseRecipientsInput(input: string): { ok: EmailAddress[]; invalid: string[] } {
  const ok: EmailAddress[] = [];
  const invalid: string[] = [];
  for (const a of parseAddressList(input)) {
    if (isValidEmail(a.address)) ok.push(a);
    else invalid.push(a.address);
  }
  return { ok, invalid };
}

export function formatAddress(a: EmailAddress): string {
  return a.name ? `${a.name} <${a.address}>` : a.address;
}
