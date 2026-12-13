import type { Node as PMNode } from '@tiptap/pm/model';
import { Extension, mergeAttributes, Node, type Editor } from '@tiptap/react';

/** Bordas de parágrafo, como no Word. */
export const BORDERS: Record<string, string> = {
  bottom: 'border-bottom:1px solid #000000;padding-bottom:2px',
  top: 'border-top:1px solid #000000;padding-top:2px',
  left: 'border-left:1px solid #000000;padding-left:4px',
  right: 'border-right:1px solid #000000;padding-right:4px',
  box: 'border:1px solid #000000;padding:2px 4px',
};

/** Efeitos de texto (funcionam na maioria dos programas de e-mail modernos). */
export const EFFECTS: Record<string, string> = {
  sombra: 'text-shadow:1px 1px 2px rgba(0,0,0,0.45)',
  contorno: '-webkit-text-stroke:0.6px #000000',
  brilho: 'text-shadow:0 0 4px #ffd54f,0 0 8px #ffd54f',
  relevo: 'text-shadow:1px 1px 0 #ffffff,-1px -1px 0 rgba(0,0,0,0.35)',
};

/** Estilos de sublinhado. */
export const UNDERLINES: Record<string, string> = {
  duplo: 'text-decoration:underline double',
  grosso: 'text-decoration:underline;text-decoration-thickness:2px',
  pontilhado: 'text-decoration:underline dotted',
  tracejado: 'text-decoration:underline dashed',
  ondulado: 'text-decoration:underline wavy',
};

const styleAttr = (
  name: string,
  toCss: (v: string) => string,
  parse: (el: HTMLElement) => string | null,
) => ({
  default: null,
  parseHTML: parse,
  renderHTML: (attrs: Record<string, unknown>) => {
    const v = attrs[name];
    return typeof v === 'string' && v ? { style: toCss(v) } : {};
  },
});

const dataAttr = (name: string, table: Record<string, string>) => ({
  default: null,
  parseHTML: (el: HTMLElement) => el.getAttribute(`data-${name}`),
  renderHTML: (attrs: Record<string, unknown>) => {
    const v = attrs[name];
    return typeof v === 'string' && table[v] ? { [`data-${name}`]: v, style: table[v] } : {};
  },
});

const round = (n: number) => Math.round(n * 100) / 100;

/** "12pt" → "12"; "0px" → "0"; outro valor → null. */
function ptOf(v: string): string | null {
  if (v === '0' || v === '0px' || v === '0pt') return '0';
  const m = /^(\d+(?:\.\d+)?)pt$/.exec(v);
  return m ? m[1]! : null;
}

/** CSS do espaçamento entre linhas. */
export function lineHeightCss(v: string): string {
  const [mode, n] = v.split(':');
  if (mode === 'exato') return `${Number(n)}pt`;
  if (mode === 'minimo') return `max(1.15em, ${Number(n)}pt)`;
  return String(Number(v) || 1.15);
}

/** Formatação de parágrafo e de caractere além do básico (espaçamento, recuo, bordas, efeitos…). */
export const WordFormat = Extension.create({
  name: 'wordFormat',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          // Entre linhas: "1.5" (múltiplo), "exato:18" (pontos exatos) ou "minimo:18" (pelo menos).
          lineHeight: {
            default: null,
            parseHTML: (el: HTMLElement) => {
              if (el.dataset.lineHeight) return el.dataset.lineHeight;
              const v = el.style.lineHeight;
              if (!v) return null;
              const pt = /^(\d+(?:\.\d+)?)pt$/.exec(v);
              return pt ? `exato:${pt[1]}` : v;
            },
            renderHTML: (a: Record<string, unknown>) => {
              const v = a.lineHeight;
              if (typeof v !== 'string' || !v) return {};
              return { 'data-line-height': v, style: `line-height:${lineHeightCss(v)}` };
            },
          },
          // Espaço antes e depois do parágrafo, em pontos ("0", "6", "12"…).
          spaceBefore: {
            default: null,
            parseHTML: (el: HTMLElement) => ptOf(el.style.marginTop),
            renderHTML: (a: Record<string, unknown>) =>
              typeof a.spaceBefore === 'string' && a.spaceBefore !== ''
                ? { style: `margin-top:${a.spaceBefore}pt` }
                : {},
          },
          spaceAfter: {
            default: null,
            parseHTML: (el: HTMLElement) => ptOf(el.style.marginBottom),
            renderHTML: (a: Record<string, unknown>) =>
              typeof a.spaceAfter === 'string' && a.spaceAfter !== ''
                ? { style: `margin-bottom:${a.spaceAfter}pt` }
                : {},
          },
          // Recuo à esquerda em cm (com o deslocamento somado, quando houver).
          indent: {
            default: 0,
            parseHTML: (el: HTMLElement) => {
              if (el.dataset.indent) return Number(el.dataset.indent) || 0;
              const em = /^(\d+(?:\.\d+)?)em$/.exec(el.style.marginLeft);
              if (em) return (Number(em[1]) / 2) * 1.25; // formato antigo (níveis de 2em)
              const cm = /^(-?\d+(?:\.\d+)?)cm$/.exec(el.style.marginLeft);
              return cm ? Number(cm[1]) : 0;
            },
            renderHTML: (a: Record<string, unknown>) => {
              const left = typeof a.indent === 'number' ? a.indent : 0;
              const first = typeof a.firstLine === 'number' ? a.firstLine : 0;
              // Deslocamento (primeira linha para fora): a margem leva o recuo todo.
              const margin = left + (first < 0 ? -first : 0);
              return margin > 0 || left !== 0
                ? { 'data-indent': String(left), style: `margin-left:${round(margin)}cm` }
                : {};
            },
          },
          indentRight: {
            default: 0,
            parseHTML: (el: HTMLElement) => {
              const cm = /^(\d+(?:\.\d+)?)cm$/.exec(el.style.marginRight);
              return cm ? Number(cm[1]) : 0;
            },
            renderHTML: (a: Record<string, unknown>) =>
              typeof a.indentRight === 'number' && a.indentRight > 0
                ? { style: `margin-right:${round(a.indentRight)}cm` }
                : {},
          },
          // Primeira linha: positivo = recuo da primeira linha; negativo = deslocamento.
          firstLine: {
            default: 0,
            parseHTML: (el: HTMLElement) => {
              const cm = /^(-?\d+(?:\.\d+)?)cm$/.exec(el.style.textIndent);
              return cm ? Number(cm[1]) : 0;
            },
            renderHTML: (a: Record<string, unknown>) =>
              typeof a.firstLine === 'number' && a.firstLine !== 0
                ? { style: `text-indent:${round(a.firstLine)}cm` }
                : {},
          },
          // Não adicionar espaço entre parágrafos do mesmo estilo.
          contextual: {
            default: false,
            parseHTML: (el: HTMLElement) => el.hasAttribute('data-contextual'),
            renderHTML: (a: Record<string, unknown>) =>
              a.contextual ? { 'data-contextual': '' } : {},
          },
          shading: styleAttr(
            'shading',
            (v) => `background-color:${v}`,
            (el) => el.style.backgroundColor || null,
          ),
          border: dataAttr('border', BORDERS),
          // Estilo de parágrafo do perfil (ex.: "destaque" = Texto destacado).
          estilo: {
            default: null,
            parseHTML: (el: HTMLElement) => el.getAttribute('data-estilo'),
            renderHTML: (a: Record<string, unknown>) =>
              a.estilo === 'destaque' ? { 'data-estilo': 'destaque' } : {},
          },
        },
      },
      {
        types: ['bulletList', 'orderedList'],
        attributes: {
          listStyle: styleAttr(
            'listStyle',
            (v) => `list-style-type:${v}`,
            (el) => el.style.listStyleType || null,
          ),
        },
      },
      {
        types: ['textStyle'],
        attributes: {
          effect: dataAttr('effect', EFFECTS),
          underlineStyle: dataAttr('underlineStyle', UNDERLINES),
        },
      },
    ];
  },
});

/** Muda maiúsculas/minúsculas da seleção, mantendo a formatação. */
export function changeCase(
  editor: Editor,
  mode: 'sentence' | 'lower' | 'upper' | 'title' | 'toggle',
): void {
  const { from, to, empty } = editor.state.selection;
  if (empty) return;
  const L = 'pt-BR';
  const tr = editor.state.tr;
  let sentenceStart = true;
  let wordStart = true;
  editor.state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.isBlock) {
      sentenceStart = true;
      wordStart = true;
    }
    if (!node.isText || !node.text) return;
    const s = Math.max(from, pos);
    const e = Math.min(to, pos + node.text.length);
    const orig = node.text.slice(s - pos, e - pos);
    let out = '';
    for (const ch of orig) {
      const isLetter = /\p{L}/u.test(ch);
      const lower = ch.toLocaleLowerCase(L);
      const upper = ch.toLocaleUpperCase(L);
      if (mode === 'lower') out += lower;
      else if (mode === 'upper') out += upper;
      else if (mode === 'toggle') out += ch === upper ? lower : upper;
      else if (mode === 'title') out += isLetter && wordStart ? upper : lower;
      else out += isLetter && sentenceStart ? upper : lower;
      if (isLetter) {
        sentenceStart = false;
        wordStart = false;
      } else {
        if (/[.!?]/.test(ch)) sentenceStart = true;
        if (/[\s\-(/"'“]/.test(ch)) wordStart = true;
      }
    }
    if (out !== orig && out.length === orig.length)
      tr.replaceWith(s, e, editor.state.schema.text(out, node.marks));
  });
  if (tr.docChanged) editor.view.dispatch(tr);
}

/**
 * Classifica em ordem alfabética: a lista em que o cursor está, ou os parágrafos selecionados.
 * Devolve false quando não há o que ordenar.
 */
export function sortSelection(editor: Editor, desc: boolean): boolean {
  const { $from, $to } = editor.state.selection;
  const coll = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
  let start = -1;
  let end = -1;
  let nodes: PMNode[] = [];
  for (let d = $from.depth; d > 0; d--) {
    const n = $from.node(d);
    if (n.type.name === 'bulletList' || n.type.name === 'orderedList') {
      start = $from.before(d) + 1;
      end = $from.after(d) - 1;
      n.forEach((c) => nodes.push(c));
      break;
    }
  }
  if (start < 0) {
    const range = $from.blockRange($to);
    if (!range) return false;
    for (let i = range.startIndex; i < range.endIndex; i++) nodes.push(range.parent.child(i));
    start = range.start;
    end = range.end;
  }
  if (nodes.length < 2) return false;
  nodes = [...nodes].sort((a, b) => coll.compare(a.textContent, b.textContent) * (desc ? -1 : 1));
  editor.view.dispatch(editor.state.tr.replaceWith(start, end, nodes));
  return true;
}

export type PageLayout = 'livre' | 'a4-retrato' | 'a4-paisagem';

/** Quebra de página (Ctrl+Enter), como no Word. Na impressão, o texto seguinte vai para outra folha. */
export const PageBreak = Node.create({
  name: 'pageBreak',
  // Prioridade maior que a da quebra de linha (que também usa Ctrl+Enter).
  priority: 1000,
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-page-break': 'true',
        style: 'page-break-after:always;break-after:page',
      }),
    ];
  },
  addKeyboardShortcuts() {
    return {
      'Mod-Enter': () => this.editor.commands.insertContent({ type: this.name }),
      'Ctrl-Enter': () => this.editor.commands.insertContent({ type: this.name }),
    };
  },
});
