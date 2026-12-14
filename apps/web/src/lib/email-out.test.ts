import { GMAIL_FONTS, toGmailFont } from './fonts';
import { describe, expect, it } from 'vitest';
import { buildMime } from '../providers/mime';
import { htmlToPlainText, textToEditorHtml, toEmailHtml } from './email-out';
import { PRESETS } from './style-profiles';

const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('editor → e-mail', () => {
  it('coloca estilos no próprio elemento e mantém a formatação', () => {
    const { html } = toEmailHtml(
      '<p style="text-align: center"><strong>Olá</strong> <span style="color: #ff0000; font-size: 14pt; font-family: Georgia, serif">mundo</span></p><p></p><table><tbody><tr><th><p>A</p></th></tr><tr><td><p>1</p></td></tr></tbody></table>',
    );
    expect(html).toMatch(/^<div style="font-family:Arial/);
    expect(html).toContain('<strong>Olá</strong>');
    expect(html).toContain('color: #ff0000');
    expect(html).toContain('text-align: center');
    expect(html).toMatch(/<p style="[^"]*;margin:0"><br><\/p>/);
    expect(html).toMatch(/<table[^>]*border-collapse:collapse/);
    expect(html).toMatch(/<td[^>]*border:1px solid #b5b5b5/);
  });

  it('Gmail: sem lacunas, fontes do Gmail e texto uniforme', () => {
    const juridico = PRESETS.find((p) => p.name.startsWith('Jurídico'))!.styles;
    const styles = {
      ...juridico,
      titulo1: { ...juridico.titulo1, font: 'Arial, sans-serif', size: 10 },
      destaque: { ...juridico.destaque, font: '"Palatino Linotype", serif', size: 9 },
    };
    const { html } = toEmailHtml(
      '<p></p><p>Início</p><p></p><p></p><p></p><p></p><h1>Título</h1>' +
        '<p data-estilo="destaque">Destaque</p><p><span style="font-family: Lora, Georgia, serif">x</span></p><p></p>',
      'livre',
      styles,
    );
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const ps = [...doc.querySelectorAll('div > p, div > h1')];
    // Linhas em branco: nenhuma no começo/fim; quatro seguidas viram uma, sem espaçamento.
    expect(ps.map((e) => e.textContent || '∅')).toEqual(['Início', '∅', 'Título', 'Destaque', 'x']);
    expect((ps[1] as HTMLElement).style.margin).toBe('0px');
    // Título e destaque na fonte do Corpo (Times) e nunca menores que ele (12 pt).
    for (const el of [ps[2], ps[3]] as HTMLElement[]) {
      expect(el.style.fontFamily).toContain('Times New Roman');
      expect(el.style.fontSize).toBe('12pt');
    }
    // Fonte que o Gmail não tem vira a mais parecida.
    expect(html).not.toMatch(/Lora|Palatino/);
    expect((doc.querySelector('span') as HTMLElement).style.fontFamily).toContain('Georgia');
  });

  it('imagens coladas viram anexos embutidos (cid) e vão como multipart/related', () => {
    const { html, inlineImages } = toEmailHtml(
      `<p><img src="data:image/png;base64,${PNG}" alt="x"></p>`,
    );
    expect(inlineImages).toHaveLength(1);
    expect(html).toContain(`src="cid:${inlineImages[0]!.contentId}"`);
    expect(inlineImages[0]!.data[1]).toBe(0x50); // "P" de PNG
    const mime = buildMime({
      from: { address: 'a@exemplo.com' },
      to: [{ address: 'b@exemplo.com' }],
      subject: 'Teste',
      text: 'x',
      html,
      inlineImages,
    });
    expect(mime).toMatch(/Content-Type: multipart\/related; type="multipart\/alternative"/);
    expect(mime).toContain(`Content-ID: <${inlineImages[0]!.contentId}>`);
    expect(mime).toContain('Content-Disposition: inline; filename="imagem-1.png"');
  });

  it('aplica o perfil de estilos (títulos, subtítulos, destaque e corpo)', () => {
    const juridico = PRESETS.find((p) => p.name.startsWith('Jurídico'))!.styles;
    const { html } = toEmailHtml(
      '<h1>Petição</h1><h4>Dos fatos</h4><p>Texto.</p><p data-estilo="destaque">Atenção</p>',
      'livre',
      juridico,
    );
    expect(html).toMatch(/<h1 style="[^"]*Times New Roman[^"]*text-transform:uppercase/);
    expect(html).toMatch(/<h4 style="[^"]*font-weight:bold/);
    expect(html).toMatch(
      /<p style="[^"]*text-align:justify[^"]*text-indent:1.25cm[^"]*">Texto.<\/p>/,
    );
    expect(html).toMatch(/data-estilo="destaque" style="[^"]*background-color:#FFF2CC/);
  });

  it('gera o texto puro e converte texto em parágrafos escapados', () => {
    expect(htmlToPlainText('<p>Linha 1</p><ul><li><p>item</p></li></ul>')).toBe('Linha 1\n• item');
    expect(textToEditorHtml('a<b\nc')).toBe('<p>a&lt;b</p><p>c</p>');
  });
});

describe('fontes do Gmail', () => {
  it('troca qualquer fonte pela mais parecida que o Gmail tem', () => {
    expect(toGmailFont('"Palatino Linotype", Palatino, serif')).toContain('Georgia');
    expect(toGmailFont('Calibri, Carlito, sans-serif')).toContain('Arial');
    expect(toGmailFont('"EB Garamond", serif')).toContain('Garamond');
    expect(toGmailFont('Tinos, serif')).toContain('Times New Roman');
    expect(toGmailFont('Consolas')).toContain('Courier New');
    expect(toGmailFont('Verdana')).toBe('Verdana, sans-serif');
    expect(GMAIL_FONTS.map((f) => f.name)).not.toContain('Palatino Linotype');
  });
});
