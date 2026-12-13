import { describe, expect, it } from 'vitest';
import {
  decodeText,
  deleteAllContacts,
  deleteContacts,
  importContactsFile,
  parseContactsCsv,
  parseVCard,
  toVCard,
} from './contacts';
import { db } from './db';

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

describe('importar contatos .csv', () => {
  it('lê o CSV do Google Contatos (vários e-mails e telefone)', () => {
    const csv =
      'First Name,Middle Name,Last Name,Organization Name,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Label,Phone 1 - Value,Notes\n' +
      'Ana,Maria,Souza,Escritório Souza,* Home,ana@exemplo.com ::: ana.souza@trabalho.com,Mobile,+55 91 99999-0000,"Cliente, desde 2020"\n' +
      'Sem,,Email,,,,,,\n';
    const list = parseContactsCsv(csv);
    expect(list).toHaveLength(2);
    expect(list[0]).toEqual({
      email: 'ana@exemplo.com',
      name: 'Ana Maria Souza',
      phone: '+55 91 99999-0000',
      company: 'Escritório Souza',
      notes: 'Cliente, desde 2020',
    });
    expect(list[1]!.email).toBe('ana.souza@trabalho.com');
  });

  it('lê o CSV do Outlook em português (ponto e vírgula, acentos do Windows)', () => {
    const csv =
      'Nome;Sobrenome;Endereço de email;Celular;Empresa\r\nJoão;Araújo;joao@exemplo.com.br;(91) 98888-1111;Tribunal\r\n';
    const bytes = new Uint8Array([...csv].map((c) => c.charCodeAt(0)));
    const text = decodeText(bytes);
    expect(text).toContain('João');
    expect(parseContactsCsv(text)).toEqual([
      {
        email: 'joao@exemplo.com.br',
        name: 'João Araújo',
        phone: '(91) 98888-1111',
        company: 'Tribunal',
      },
    ]);
  });

  it('aceita planilha simples, com ou sem cabeçalho', () => {
    expect(parseContactsCsv('Nome,E-mail\nBeto,BETO@Exemplo.com\n')).toEqual([
      { email: 'beto@exemplo.com', name: 'Beto' },
    ]);
    expect(parseContactsCsv('Caio;caio@exemplo.com\n')).toEqual([
      { email: 'caio@exemplo.com', name: 'Caio' },
    ]);
  });

  it('importa .csv e .vcf pelo conteúdo', async () => {
    const r = await importContactsFile(
      new TextEncoder().encode('Nome,Email\nDuda,duda@exemplo.com\n'),
    );
    expect(r).toEqual({ added: 1, updated: 0, kind: 'csv' });
    expect((await db.contacts.get('duda@exemplo.com'))?.source).toBe('csv');
  });
});

describe('apagar todos os contatos', () => {
  it('apaga a lista inteira e diz quantos eram', async () => {
    await db.contacts.clear();
    await importContactsFile(new TextEncoder().encode('Nome,Email\nA,a@x.com\nB,b@x.com\n'));
    expect(await deleteAllContacts()).toBe(2);
    expect(await db.contacts.count()).toBe(0);
  });
});

describe('apagar contatos selecionados', () => {
  it('apaga só os escolhidos e conta os que existiam', async () => {
    await db.contacts.clear();
    await importContactsFile(
      new TextEncoder().encode('Nome,Email\nA,a@x.com\nB,b@x.com\nC,c@x.com\n'),
    );
    expect(await deleteContacts(['A@x.com', 'c@x.com', 'nao@existe.com'])).toBe(2);
    expect((await db.contacts.toArray()).map((c) => c.id)).toEqual(['b@x.com']);
  });
});
