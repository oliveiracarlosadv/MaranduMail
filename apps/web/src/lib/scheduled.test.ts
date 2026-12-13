import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAdapter, unregisterAdapter, type MailAdapter } from './adapters';
import { db } from './db';
import { MAX_ATTEMPTS, quickTimes, scheduleMessage, sendDueScheduled } from './scheduled';

const message = {
  from: { name: 'Ana', address: 'ana@exemplo.com' },
  to: [{ name: 'Beto', address: 'beto@exemplo.com' }],
  subject: 'Relatório',
  text: 'Olá',
  html: '<p>Olá</p>',
};

async function add(sendAt: number) {
  return db.scheduled.add({
    id: crypto.randomUUID(),
    accountId: 'imap:ana@exemplo.com',
    sendAt,
    createdAt: Date.now(),
    status: 'pendente',
    attempts: 0,
    subject: 'Relatório',
    toLabel: 'Beto',
    message,
    recipients: ['beto@exemplo.com'],
  });
}

describe('envio programado', () => {
  beforeEach(async () => {
    await db.scheduled.clear();
    await db.contacts.clear();
    unregisterAdapter('imap:ana@exemplo.com');
  });

  it('não aceita horário no passado', async () => {
    await expect(
      scheduleMessage({
        accountId: 'x',
        sendAt: Date.now() - 1000,
        subject: '',
        toLabel: '',
        message,
        recipients: [],
      }),
    ).rejects.toThrow(/futuro/);
  });

  it('só envia quando a hora chega, monta o MIME na hora e salva o contato', async () => {
    const send = vi.fn(async () => {});
    registerAdapter('imap:ana@exemplo.com', { send } as unknown as MailAdapter);
    await add(Date.now() + 60 * 60_000);
    await add(Date.now() - 1000);
    expect(await sendDueScheduled()).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    const arg = (send.mock.calls[0] as unknown as [{ mime: string; recipients: string[] }])[0];
    expect(arg.recipients).toEqual(['beto@exemplo.com']);
    expect(arg.mime).toContain('Subject: =?UTF-8?B?');
    expect(arg.mime).toMatch(/^Date: /m);
    expect(await db.scheduled.count()).toBe(1);
    expect(await db.contacts.get('beto@exemplo.com')).toBeTruthy();
  });

  it('sem a senha da conta, espera; com erro, guarda o motivo e conta a tentativa', async () => {
    const id = await add(Date.now() - 1000);
    expect(await sendDueScheduled()).toBe(0);
    expect((await db.scheduled.get(id))?.lastError).toMatch(/senha/);
    registerAdapter('imap:ana@exemplo.com', {
      send: async () => {
        throw new Error('Servidor fora do ar');
      },
    } as unknown as MailAdapter);
    await sendDueScheduled();
    const r = await db.scheduled.get(id);
    expect(r).toMatchObject({ status: 'erro', attempts: 1, lastError: 'Servidor fora do ar' });
    expect(MAX_ATTEMPTS).toBeGreaterThan(1);
  });

  it('atalhos de horário ficam no futuro', () => {
    const now = new Date(2026, 11, 14, 10, 0); // segunda, 10h
    const q = quickTimes(now);
    expect(q.every((x) => x.at.getTime() > now.getTime())).toBe(true);
    expect(q.map((x) => x.label)).toContain('Amanhã às 08:00');
  });
});
