import { Extension } from '@tiptap/react';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { PageLayout } from './editor-format';

/** 1 mm em pixels de CSS. */
export const MM = 96 / 25.4;
/** Margem da folha (igual ao padding de .folha-a4 .marandu-editor). */
export const PAGE_MARGIN_MM = 20;

export const autoPaginationKey = new PluginKey<DecorationSet>('autoPaginacao');

export function pageHeightMm(page: PageLayout | undefined): number | null {
  if (page === 'a4-retrato') return 297;
  if (page === 'a4-paisagem') return 210;
  return null;
}

interface Block {
  node: PMNode;
  pos: number;
  el: HTMLElement;
  top: number;
  bottom: number;
}

export interface Spacer {
  /** Posição no documento onde entra o espaço. */
  pos: number;
  height: number;
  /** Dentro do parágrafo (divide o parágrafo entre duas folhas) ou antes de um bloco. */
  inline: boolean;
}

/** Linhas de um bloco de texto (retângulos agrupados por altura), em coordenadas da tela. */
function linesOf(el: HTMLElement): { top: number; bottom: number; left: number }[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...range.getClientRects()].filter((r) => r.height > 0 && r.width >= 0);
  const lines: { top: number; bottom: number; left: number }[] = [];
  for (const r of rects) {
    // Os retângulos vêm na ordem de leitura: basta comparar com as últimas linhas.
    let same: (typeof lines)[number] | undefined;
    for (let i = lines.length - 1; i >= Math.max(0, lines.length - 3); i--) {
      const l = lines[i]!;
      if (r.top < l.bottom - 1 && r.bottom > l.top + 1) {
        same = l;
        break;
      }
    }
    if (same) {
      same.top = Math.min(same.top, r.top);
      same.bottom = Math.max(same.bottom, r.bottom);
      same.left = Math.min(same.left, r.left);
    } else lines.push({ top: r.top, bottom: r.bottom, left: r.left });
  }
  return lines.sort((a, b) => a.top - b.top);
}

/**
 * Posição no documento do primeiro caractere da linha que começa em `lineTop` (tela).
 * Busca binária pelos caracteres do bloco: poucas medições mesmo em parágrafos enormes
 * (o posAtCoords do editor mede letra por letra e travava com textos longos colados).
 */
function lineStartPos(view: EditorView, el: HTMLElement, lineTop: number): number | null {
  const nodes: Text[] = [];
  const starts: number[] = [];
  let total = 0;
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    if (!n.length || n.parentElement?.closest('.auto-quebra')) continue;
    nodes.push(n);
    starts.push(total);
    total += n.length;
  }
  if (!total) return null;
  const range = document.createRange();
  const locate = (k: number): [Text, number] => {
    let lo = 0;
    let hi = nodes.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid]! <= k) lo = mid;
      else hi = mid - 1;
    }
    return [nodes[lo]!, k - starts[lo]!];
  };
  /** Topo do caractere k (pula espaços sem caixa, que não têm posição na tela). */
  const topOf = (k: number): number | null => {
    for (let j = k; j < Math.min(total, k + 8); j++) {
      const [n, off] = locate(j);
      range.setStart(n, off);
      range.setEnd(n, off + 1);
      const r = range.getClientRects()[0];
      if (r && r.height > 0) return r.top;
    }
    return null;
  };
  let lo = 0;
  let hi = total - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const t = topOf(mid);
    if (t !== null && t >= lineTop - 1) {
      found = mid;
      hi = mid - 1;
    } else lo = mid + 1;
  }
  if (found < 0) return null;
  const [n, off] = locate(found);
  try {
    return view.posAtDOM(n, off);
  } catch {
    return null;
  }
}

function collectBlocks(view: EditorView, origin: number): Block[] {
  const out: Block[] = [];
  view.state.doc.descendants((node, pos) => {
    const leaf =
      node.isTextblock ||
      node.type.name === 'pageBreak' ||
      node.type.name === 'table' ||
      (node.isBlock && node.isAtom);
    if (!leaf) return true;
    const el = view.nodeDOM(pos);
    if (el instanceof HTMLElement) {
      const r = el.getBoundingClientRect();
      out.push({ node, pos, el, top: r.top - origin, bottom: r.bottom - origin });
    }
    return false;
  });
  return out;
}

/**
 * Calcula onde pôr espaços para que nada passe da margem de baixo da folha:
 * o que não cabe continua no topo da folha seguinte (depois da margem de cima).
 * As medidas são feitas SEM espaços na tela; `shift` acumula o quanto tudo já desceu.
 */
export function computeSpacers(view: EditorView, pageH: number, margin: number): Spacer[] {
  const origin = view.dom.getBoundingClientRect().top;
  const blocks = collectBlocks(view, origin);
  const contentH = pageH - 2 * margin;
  const spacers: Spacer[] = [];
  let shift = 0;
  let forcePage: number | null = null;

  for (const b of blocks) {
    const top = b.top + shift;
    const bottom = b.bottom + shift;
    const k = Math.max(0, Math.floor(top / pageH));
    const start = k * pageH + margin;
    const end = k * pageH + pageH - margin;
    let target: number | null = null;

    if (forcePage !== null) {
      target = Math.max(forcePage, k) * pageH + margin;
      if (target <= top + 0.5) target = null;
      forcePage = null;
    } else if (k > 0 && top < start - 0.5) target = start;
    else if (top > end - 1) target = (k + 1) * pageH + margin;
    else if (bottom > end + 0.5) {
      if (b.node.isTextblock) {
        // Divide o parágrafo na linha que passa do fim da folha (como no Word).
        const lines = linesOf(b.el);
        let pageEnd = end;
        let page = k;
        let splitAny = false;
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]!;
          const lt = line.top - origin + shift;
          const lb = line.bottom - origin + shift;
          if (lb <= pageEnd + 0.5) continue;
          if (i === 0) break; // nem a primeira linha cabe: o bloco todo desce
          const at = lineStartPos(view, b.el, line.top);
          if (at === null || at <= b.pos + 1 || at >= b.pos + b.node.nodeSize - 1) break;
          page += 1;
          const h = page * pageH + margin - lt;
          spacers.push({ pos: at, height: h, inline: true });
          shift += h;
          pageEnd = page * pageH + pageH - margin;
          splitAny = true;
        }
        if (!splitAny && bottom - top <= contentH) target = (k + 1) * pageH + margin;
      } else if (bottom - top <= contentH) target = (k + 1) * pageH + margin;
    }

    if (target !== null) {
      // O espaço impede que as margens dos parágrafos vizinhos se juntem: desconta isso.
      const prev = b.el.previousElementSibling;
      const mt = parseFloat(getComputedStyle(b.el).marginTop) || 0;
      const mb = prev ? parseFloat(getComputedStyle(prev).marginBottom) || 0 : 0;
      const move = target - top;
      spacers.push({ pos: b.pos, height: Math.max(0, move - Math.min(mt, mb)), inline: false });
      shift += move;
    }
    if (b.node.type.name === 'pageBreak') forcePage = Math.floor((b.bottom + shift) / pageH) + 1;
  }
  return spacers;
}

function spacerEl(s: Spacer): HTMLElement {
  const el = document.createElement(s.inline ? 'span' : 'div');
  el.className = 'auto-quebra';
  el.contentEditable = 'false';
  el.setAttribute('aria-hidden', 'true');
  el.style.display = 'block';
  el.style.height = `${s.height}px`;
  return el;
}

export interface AutoPaginationStorage {
  page: PageLayout | undefined;
}

/**
 * Quebra de página automática na folha A4: só na tela (não altera o e-mail enviado).
 * Mede a folha a cada mudança e insere espaços para o texto continuar na folha seguinte.
 */
export const AutoPagination = Extension.create<object, AutoPaginationStorage>({
  name: 'autoPagination',

  addStorage() {
    return { page: undefined };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const currentPage = () =>
      (editor.storage as unknown as Record<string, AutoPaginationStorage | undefined>)
        .autoPagination?.page;
    let applying = false;
    let frame = 0;
    let lastSig = '';

    const run = (view: EditorView) => {
      frame = 0;
      if (view.isDestroyed) return;
      const mm = pageHeightMm(currentPage());
      const current = autoPaginationKey.getState(view.state) ?? DecorationSet.empty;
      applying = true;
      try {
        if (mm === null) {
          view.dom.style.minHeight = '';
          lastSig = '';
          if (current !== DecorationSet.empty)
            view.dispatch(view.state.tr.setMeta(autoPaginationKey, DecorationSet.empty));
          return;
        }
        const pageH = mm * MM;
        const margin = PAGE_MARGIN_MM * MM;
        // Segura a altura para a tela não pular enquanto mede.
        view.dom.style.minHeight = `${view.dom.offsetHeight}px`;
        if (current.find().length)
          view.dispatch(view.state.tr.setMeta(autoPaginationKey, DecorationSet.empty));
        const spacers = computeSpacers(view, pageH, margin);
        const sig = spacers.map((s) => `${s.pos}:${Math.round(s.height)}`).join(',');
        const decos = DecorationSet.create(
          view.state.doc,
          spacers.map((s) =>
            Decoration.widget(s.pos, () => spacerEl(s), {
              side: -1,
              key: `pg-${s.pos}-${Math.round(s.height)}-${s.inline ? 'i' : 'b'}`,
              ignoreSelection: true,
            }),
          ),
        );
        view.dispatch(view.state.tr.setMeta(autoPaginationKey, decos));
        lastSig = sig;
        // Folhas inteiras: a altura sempre é um múltiplo da folha.
        view.dom.style.minHeight = '';
        const h = view.dom.scrollHeight;
        view.dom.style.minHeight = `${Math.max(1, Math.ceil((h - 1) / pageH)) * pageH}px`;
      } finally {
        applying = false;
      }
    };

    return [
      new Plugin<DecorationSet>({
        key: autoPaginationKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const meta = tr.getMeta(autoPaginationKey) as DecorationSet | 'recalcular' | undefined;
            if (meta instanceof DecorationSet) return meta;
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return autoPaginationKey.getState(state);
          },
        },
        view(view) {
          let wait = 0;
          let lastDoc = view.state.doc;
          const schedule = () => {
            if (applying || frame || wait) return;
            // Digitando: espera uma pausa curta para recalcular as folhas (não a cada letra).
            const typing = view.state.doc !== lastDoc;
            lastDoc = view.state.doc;
            if (typing)
              wait = window.setTimeout(() => {
                wait = 0;
                if (!frame) frame = requestAnimationFrame(() => run(view));
              }, 150);
            else frame = requestAnimationFrame(() => run(view));
          };
          const ro = new ResizeObserver(schedule);
          ro.observe(view.dom);
          void document.fonts?.ready.then(schedule);
          schedule();
          return {
            update: schedule,
            destroy() {
              ro.disconnect();
              if (frame) cancelAnimationFrame(frame);
              frame = 0;
              window.clearTimeout(wait);
              wait = 0;
              void lastSig;
            },
          };
        },
      }),
    ];
  },
});

/** Diz à paginação qual folha está em uso e recalcula. */
export function setPaginationPage(
  editor: { storage: unknown; view: EditorView; state: EditorView['state']; isDestroyed: boolean },
  page: PageLayout | undefined,
): void {
  if (editor.isDestroyed) return;
  const st = (editor.storage as Record<string, AutoPaginationStorage | undefined>).autoPagination;
  if (!st) return;
  st.page = page && page !== 'livre' ? page : undefined;
  editor.view.dispatch(editor.state.tr.setMeta(autoPaginationKey, 'recalcular'));
}
