import { describe, expect, it } from 'vitest';
import { printableHtml } from './print';

describe('impressão', () => {
  it('monta cabeçalho com remetente, destinatários, data e anexos, escapando o texto', () => {
    const html = printableHtml({
      subject: 'Contrato <urgente>',
      from: { name: 'Ana', address: 'ana@exemplo.com' },
      to: [{ address: 'b@exemplo.com' }],
      cc: [],
      date: Date.UTC(2026, 11, 13, 15, 0),
      attachments: ['contrato.pdf'],
      bodyHtml: '<p>Olá</p>',
    });
    expect(html).toContain('<title>Contrato &lt;urgente&gt;</title>');
    expect(html).toContain('Ana &lt;ana@exemplo.com&gt;');
    expect(html).toContain('<th>Para:</th><td>b@exemplo.com</td>');
    expect(html).toContain('<th>Anexos:</th><td>contrato.pdf</td>');
    expect(html).not.toContain('<th>Cc:</th>');
    expect(html).toContain('<p>Olá</p>');
  });
});
