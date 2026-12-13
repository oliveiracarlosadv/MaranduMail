import { describe, expect, it } from 'vitest';
import { MaranduDB, type MessageRecord } from './db';
import { addLocalSent, reconcileLocalSent } from './local-sent';

const msg = {
  from: { address: 'eu@exemplo.com' },
  to: [{ name: 'Ana', address: 'ana@exemplo.com' }],
  subject: 'Proposta',
  html: '<p>Oi</p>',
  text: 'Oi, Ana',
  messageId: '<1@marandu>',
};

describe('Enviados na hora', () => {
  it('mostra o e-mail enviado em Enviados e troca pela cópia do servidor quando ela chega', async () => {
    const d = new MaranduDB(`enviados-${crypto.randomUUID()}`);
    await addLocalSent(d, 'imap:eu', msg, 1_000_000);
    const sent = await d.messages.where('roles').equals('sent').toArray();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.snippet).toBe('Oi, Ana');

    const other = {
      ...sent[0]!,
      id: '9',
      key: 'imap:eu:9',
      subject: 'Outro assunto',
    } as MessageRecord;
    await reconcileLocalSent(d, 'imap:eu', [other], 1_000_000);
    expect(await d.messages.count()).toBe(1);

    const real = {
      ...sent[0]!,
      id: '10',
      key: 'imap:eu:10',
      receivedAt: 1_060_000,
    } as MessageRecord;
    await d.messages.put(real);
    await reconcileLocalSent(d, 'imap:eu', [real], 1_060_000);
    const left = await d.messages.toArray();
    expect(left.map((m) => m.id)).toEqual(['10']);
  });
});
