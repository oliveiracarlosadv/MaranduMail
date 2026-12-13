import { describe, expect, it } from 'vitest';
import { printableHtml, printFileName } from './print';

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
    expect(html).toContain('<th>REMETENTE:</th><td>Ana &lt;ana@exemplo.com&gt;</td>');
    expect(html).toContain('<th>DESTINATÁRIO:</th><td>b@exemplo.com</td>');
    expect(html).toMatch(/<th>DATA DE ENVIO:<\/th><td>13\/12\/2026, domingo, às \d\d:\d\d<\/td>/);
    expect(html).toContain('<th>ASSUNTO:</th><td>Contrato &lt;urgente&gt;</td>');
    expect(html).toContain('<th>ANEXOS:</th><td>contrato.pdf</td>');
    expect(html).not.toContain('<th>CÓPIA:</th>');
    expect(html).toMatch(/ASSUNTO:[\s\S]*<hr class="linha">[\s\S]*<p>Olá<\/p>/);
  });

  it('nome do arquivo ao salvar é o assunto, sem caracteres proibidos', () => {
    expect(printFileName('Intimação: processo 0808713-70/2026 <urgente>?')).toBe(
      'Intimação processo 0808713-70 2026 urgente',
    );
    expect(printFileName('   ')).toBe('E-mail sem assunto');
  });
});
