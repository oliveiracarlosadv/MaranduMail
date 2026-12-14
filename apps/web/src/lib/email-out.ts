import { base64ToBytes } from '../providers/encoding';
import type { OutgoingAttachment } from '../providers/mime';
import { toGmailFont } from './fonts';
import {
  DEFAULT_STYLES,
  styleCss,
  uniformStyles,
  type StyleKey,
  type TextStyleDef,
} from './style-profiles';

export type InlineImage = OutgoingAttachment & { contentId: string };

/**
 * Converte o HTML do editor em HTML para e-mail: estilos no próprio elemento (os programas de
 * e-mail ignoram folhas de estilo), tabelas com borda e imagens coladas viram anexos embutidos (cid).
 */
export function toEmailHtml(
  editorHtml: string,
  page: 'livre' | 'a4-retrato' | 'a4-paisagem' = 'livre',
  rawStyles: Record<StyleKey, TextStyleDef> = DEFAULT_STYLES,
): { html: string; inlineImages: InlineImage[] } {
  const styles = uniformStyles(rawStyles);
  const FONT = styleCss(styles.corpo, false);
  const doc = new DOMParser().parseFromString(`<body>${editorHtml}</body>`, 'text/html');
  const add = (el: Element, css: string) => {
    const old = el.getAttribute('style')?.trim();
    el.setAttribute('style', old ? `${css};${old}` : css);
  };

  // Só fontes que o Gmail tem: qualquer outra vira a mais parecida.
  doc.querySelectorAll<HTMLElement>('[style*="font-family"]').forEach((el) => {
    el.style.fontFamily = toGmailFont(el.style.fontFamily);
  });
  // Linhas em branco: tira as do começo e do fim e junta as seguidas numa só (sem lacunas).
  const isBlank = (el: Element | null) =>
    !!el && el.tagName === 'P' && !el.textContent?.trim() && !el.querySelector('img');
  for (const p of [...doc.body.children]) {
    if (!isBlank(p)) continue;
    const prev = p.previousElementSibling;
    if (!prev || isBlank(prev) || !p.nextElementSibling) p.remove();
  }
  // "Pelo menos X pt": muitos leitores de e-mail não entendem max(); vai o valor em pontos.
  doc
    .querySelectorAll('[style*="max(1.15em"]')
    .forEach((el) =>
      el.setAttribute(
        'style',
        (el.getAttribute('style') ?? '').replace(/max\(1\.15em,\s*([\d.]+pt)\)/g, '$1'),
      ),
    );
  // Parágrafos seguidos com "não adicionar espaço entre parágrafos do mesmo estilo".
  doc.querySelectorAll('p[data-contextual]').forEach((p) => {
    const next = p.nextElementSibling;
    if (next?.tagName === 'P' && next.hasAttribute('data-contextual')) {
      p.setAttribute('style', `${p.getAttribute('style') ?? ''};margin-bottom:0`);
      next.setAttribute('style', `${next.getAttribute('style') ?? ''};margin-top:0`);
    }
  });
  doc.querySelectorAll('p').forEach((p) => {
    const blank = !p.textContent?.trim() && !p.querySelector('img');
    add(
      p,
      p.closest('td,th,li')
        ? 'margin:0'
        : blank
          ? `${styleCss(styles.corpo, false)};margin:0`
          : styleCss(p.getAttribute('data-estilo') === 'destaque' ? styles.destaque : styles.corpo),
    );
    if (!p.textContent?.trim() && !p.querySelector('img,br'))
      p.appendChild(doc.createElement('br'));
  });
  doc.querySelectorAll('ul,ol').forEach((l) => {
    add(l, 'margin:0 0 0.6em 0;padding-left:1.6em');
    if (!(l as HTMLElement).style.listStyleType) {
      const depth = (n: Element | null): number =>
        n ? (n.matches('ol') ? 1 : 0) + depth(n.parentElement?.closest('ol') ?? null) : 0;
      if (l.matches('ol')) {
        const d = depth(l);
        if (d === 2) add(l, 'list-style-type:lower-alpha');
        if (d >= 3) add(l, 'list-style-type:lower-roman');
      }
    }
  });
  doc
    .querySelectorAll('div[data-page-break]')
    .forEach((d) => d.setAttribute('style', 'page-break-after:always;break-after:page'));
  doc.querySelectorAll('table').forEach((t) => {
    add(t, 'border-collapse:collapse;margin:0.4em 0');
    t.setAttribute('cellpadding', '6');
    t.setAttribute('border', '1');
  });
  doc
    .querySelectorAll('td,th')
    .forEach((c) => add(c, 'border:1px solid #b5b5b5;padding:4px 8px;vertical-align:top'));
  doc
    .querySelectorAll('th')
    .forEach((c) => add(c, 'background:#f2f2f2;font-weight:bold;text-align:left'));
  doc.querySelectorAll('colgroup').forEach((c) => c.remove());
  doc
    .querySelectorAll('blockquote')
    .forEach((b) =>
      add(b, 'margin:0 0 0 0.8ex;border-left:2px solid #cccccc;padding-left:1ex;color:#444444'),
    );
  (
    [
      ['h1', 'titulo1'],
      ['h2', 'titulo2'],
      ['h3', 'titulo3'],
      ['h4', 'subtitulo1'],
      ['h5', 'subtitulo2'],
      ['h6', 'subtitulo3'],
    ] as const
  ).forEach(([tag, key]) =>
    doc.querySelectorAll(tag).forEach((h) => add(h, styleCss(styles[key]))),
  );
  doc.querySelectorAll('a').forEach((a) => {
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });

  const inlineImages: InlineImage[] = [];
  doc.querySelectorAll('img').forEach((img, i) => {
    add(img, 'max-width:100%;height:auto');
    const m = /^data:(image\/(png|jpeg|gif|webp));base64,(.+)$/i.exec(
      img.getAttribute('src') ?? '',
    );
    if (!m) return;
    const ext = m[2] === 'jpeg' ? 'jpg' : (m[2] ?? 'png');
    const contentId = `img${i + 1}.${crypto.randomUUID()}@marandu`;
    inlineImages.push({
      contentId,
      filename: `imagem-${i + 1}.${ext}`,
      mimeType: m[1]!.toLowerCase(),
      data: base64ToBytes(m[3]!),
    });
    img.setAttribute('src', `cid:${contentId}`);
  });

  if (page === 'livre')
    return { html: `<div style="${FONT}">${doc.body.innerHTML}</div>`, inlineImages };
  // Folha A4: largura da folha na tela e, ao imprimir, papel A4 na orientação escolhida.
  const landscape = page === 'a4-paisagem';
  const style = `<style>@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:20mm}</style>`;
  return {
    html: `${style}<div style="${FONT};max-width:${landscape ? '297mm' : '210mm'};margin:0 auto">${doc.body.innerHTML}</div>`,
    inlineImages,
  };
}

/** Texto puro equivalente (para quem não lê HTML). */
export function htmlToPlainText(editorHtml: string): string {
  const doc = new DOMParser().parseFromString(`<body>${editorHtml}</body>`, 'text/html');
  doc.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
  doc.querySelectorAll('li').forEach((li) => li.prepend('• '));
  doc.querySelectorAll('td,th').forEach((c) => c.append('\t'));
  doc.querySelectorAll('p,div,h1,h2,h3,li,tr,blockquote').forEach((b) => b.append('\n'));
  doc.querySelectorAll('img').forEach((i) => i.replaceWith('[imagem]'));
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Texto simples em parágrafos do editor. */
export function textToEditorHtml(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => `<p>${esc(l)}</p>`)
    .join('');
}
