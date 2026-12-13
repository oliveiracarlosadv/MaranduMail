import { describe, expect, it } from 'vitest';
import { parseVCard, toVCard } from './contacts';

describe('contatos (vCard)', () => {
  it('lê o .vcf do Google Contatos, com acentos e vários e-mails', () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:João da Silva',
      'N:Silva;João;;;',
      'EMAIL;TYPE=INTERNET;TYPE=HOME:Joao@Exemplo.com',
      'item1.EMAIL;TYPE=INTERNET:joao.trabalho@empresa.com.br',
      'TEL;TYPE=CELL:+55 91 99999-0000',
      'ORG:Escritório Silva;Jurídico',
      'NOTE:Cliente desde 2020\\, prefere e-mail',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:2.1',
      'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;Mar=C3=ADa;;;',
      'EMAIL:maria@exemplo.com',
      'END:VCARD',
      'BEGIN:VCARD',
      'FN:Sem e-mail',
      'TEL:123',
      'END:VCARD',
    ].join('\r\n');
    const list = parseVCard(vcf);
    expect(list.map((c) => c.email)).toEqual([
      'joao@exemplo.com',
      'joao.trabalho@empresa.com.br',
      'maria@exemplo.com',
    ]);
    expect(list[0]).toMatchObject({
      name: 'João da Silva',
      phone: '+55 91 99999-0000',
      company: 'Escritório Silva - Jurídico',
      notes: 'Cliente desde 2020, prefere e-mail',
    });
    expect(list[2]!.name).toBe('María');
  });

  it('exporta e lê de volta sem perder dados', () => {
    const now = Date.now();
    const vcf = toVCard([
      {
        id: 'a@b.com',
        email: 'a@b.com',
        name: 'Ana; Souza',
        phone: '1',
        company: 'X',
        notes: 'linha1\nlinha2',
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      },
    ]);
    expect(parseVCard(vcf)[0]).toMatchObject({
      email: 'a@b.com',
      name: 'Ana; Souza',
      notes: 'linha1\nlinha2',
    });
  });
});
