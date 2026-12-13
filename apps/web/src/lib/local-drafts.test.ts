import { describe, expect, it } from 'vitest';
import { MaranduDB } from './db';
import { deleteLocalDraft, draftSnippet, hasContent, saveLocalDraft } from './local-drafts';

const base = {
  accountId: 'imap:a@exemplo.com',
  to: '',
  cc: '',
  bcc: '',
  subject: '',
  body: '<p></p>',
  page: 'a4-retrato' as const,
};

describe('rascunhos locais', () => {
  it('só guarda quando há algo escrito', () => {
    expect(hasContent(base)).toBe(false);
    expect(hasContent({ ...base, subject: 'Oi' })).toBe(true);
    expect(hasContent({ ...base, body: '<p>Bom dia</p>' })).toBe(true);
    expect(hasContent({ ...base, to: 'ana@exemplo.com' })).toBe(true);
  });

  it('grava, atualiza mantendo a criação e apaga quando fica vazio', async () => {
    const d = new MaranduDB(`rascunhos-${crypto.randomUUID()}`);
    const r1 = await saveLocalDraft('x', { ...base, subject: 'Contrato' }, d);
    const r2 = await saveLocalDraft('x', { ...base, subject: 'Contrato', body: '<p>Segue</p>' }, d);
    expect(r2?.createdAt).toBe(r1?.createdAt);
    expect(await d.localDrafts.count()).toBe(1);
    expect(draftSnippet(r2!)).toBe('Segue');
    await saveLocalDraft('x', base, d);
    expect(await d.localDrafts.count()).toBe(0);
    await saveLocalDraft('y', { ...base, subject: 'A' }, d);
    await deleteLocalDraft('y', d);
    expect(await d.localDrafts.count()).toBe(0);
  });
});
