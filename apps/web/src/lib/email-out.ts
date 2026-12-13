import { base64ToBytes } from '../providers/encoding';
import type { OutgoingAttachment } from '../providers/mime';

export type InlineImage = OutgoingAttachment & { contentId: string };

const FONT = 'font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.4;color:#000000';

/**
 * Converte o HTML do editor em HTML para e-mail: estilos no próprio elemento (os programas de
 * e-mail ignoram folhas de estilo), tabelas com borda e imagens coladas viram anexos embutidos (cid).
 */
export function toEmailHtml(editorHtml: string): { html: string; inlineImages: InlineImage[] } {
  const doc = new DOMParser().parseFromString(`<body>${editorHtml}</body>`, 'text/html');
  const add = (el: Element, css: string) => {
    const old = el.getAttribute('style')?.trim();
    el.setAttribute('style', old ? `${css};${old}` : css);
  };

  doc.querySelectorAll('p').forEach((p) => {
    add(p, p.closest('td,th,li') ? 'margin:0' : 'margin:0 0 0.6em 0');
    if (!p.textContent?.trim() && !p.querySelector('img,br'))
      p.appendChild(doc.createElement('br'));
  });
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
  doc.querySelectorAll('h1').forEach((h) => add(h, 'font-size:20pt;margin:0.4em 0'));
  doc.querySelectorAll('h2').forEach((h) => add(h, 'font-size:16pt;margin:0.4em 0'));
  doc.querySelectorAll('h3').forEach((h) => add(h, 'font-size:13pt;margin:0.4em 0'));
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

  return { html: `<div style="${FONT}">${doc.body.innerHTML}</div>`, inlineImages };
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
