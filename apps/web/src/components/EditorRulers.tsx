import type { Editor } from '@tiptap/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** 1 cm na tela (96 pontos por polegada). */
export const CM = 96 / 2.54;
const SNAP = 0.25;

interface Geo {
  /** Início da área de texto, em px, a partir da borda esquerda da régua. */
  x: number;
  /** Largura da área de texto, em px. */
  w: number;
  /** Margens (padding) à esquerda e à direita, em px. */
  padL: number;
  padR: number;
  /** Início do texto (topo), em px, a partir do topo da régua lateral. */
  y: number;
  h: number;
  padT: number;
}

interface Para {
  indent?: number;
  indentRight?: number;
  firstLine?: number;
}

function measure(dom: HTMLElement, h: HTMLElement | null, v: HTMLElement | null): Geo | null {
  if (!h || !v) return null;
  const r = dom.getBoundingClientRect();
  const cs = getComputedStyle(dom);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padR = parseFloat(cs.paddingRight) || 0;
  const padT = parseFloat(cs.paddingTop) || 0;
  const hr = h.getBoundingClientRect();
  const vr = v.getBoundingClientRect();
  return {
    x: r.left + padL - hr.left,
    w: Math.max(0, r.width - padL - padR),
    padL,
    padR,
    y: r.top + padT - vr.top,
    h: Math.max(0, r.height - padT - (parseFloat(cs.paddingBottom) || 0)),
    padT,
  };
}

function Ticks({ length, vertical }: { length: number; vertical?: boolean }) {
  const marks: ReactNode[] = [];
  const quarters = Math.floor(length / (CM / 4));
  for (let i = 1; i <= quarters; i++) {
    const pos = (i * CM) / 4;
    const whole = i % 4 === 0;
    const half = i % 2 === 0;
    if (whole) {
      marks.push(
        <span
          key={i}
          className="absolute text-[9px] leading-none text-muted-foreground tabular-nums select-none"
          style={
            vertical
              ? { top: pos, left: '50%', transform: 'translate(-50%, -50%)' }
              : { left: pos, top: '50%', transform: 'translate(-50%, -50%)' }
          }
        >
          {i / 4}
        </span>,
      );
    } else {
      const size = half ? 6 : 3;
      marks.push(
        <span
          key={i}
          className="absolute bg-muted-foreground/60"
          style={
            vertical
              ? { top: pos, left: `calc(50% - ${size / 2}px)`, width: size, height: 1 }
              : { left: pos, top: `calc(50% - ${size / 2}px)`, height: size, width: 1 }
          }
        />,
      );
    }
  }
  return <>{marks}</>;
}

const snap = (cm: number) => Math.round(cm / SNAP) * SNAP;

/**
 * Réguas do editor (como no Word): a de cima mostra e ajusta os recuos do parágrafo
 * (▽ primeira linha, △ deslocamento, ▭ recuo à esquerda, △ recuo à direita); a lateral
 * mostra a altura do texto. Tudo em centímetros.
 */
export function EditorRulers({ editor, children }: { editor: Editor; children: ReactNode }) {
  const hRef = useRef<HTMLDivElement>(null);
  const vRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [para, setPara] = useState<Para>({});
  const [, setDrag] = useState<string | null>(null);

  const update = useCallback(() => {
    setGeo(measure(editor.view.dom, hRef.current, vRef.current));
    const a = editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph') as Para;
    setPara({
      indent: a.indent ?? 0,
      indentRight: a.indentRight ?? 0,
      firstLine: a.firstLine ?? 0,
    });
  }, [editor]);

  useLayoutEffect(() => {
    update();
  }, [update]);

  useEffect(() => {
    const dom = editor.view.dom;
    const ro = new ResizeObserver(update);
    ro.observe(dom);
    if (hRef.current) ro.observe(hRef.current);
    editor.on('transaction', update);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      editor.off('transaction', update);
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [editor, update]);

  const left = para.indent ?? 0;
  const first = para.firstLine ?? 0;
  const right = para.indentRight ?? 0;
  const firstPos = left + Math.max(first, 0);
  const bodyPos = left + Math.max(-first, 0);
  const widthCm = geo ? geo.w / CM : 0;

  const apply = (nextFirst: number, nextBody: number, nextRight = right) => {
    const f = Math.max(0, nextFirst);
    const b = Math.max(0, nextBody);
    const attrs = {
      indent: Math.min(f, b),
      firstLine: Math.round((f - b) * 100) / 100,
      indentRight: Math.max(0, Math.min(nextRight, widthCm - 1)),
    };
    editor.chain().updateAttributes('paragraph', attrs).updateAttributes('heading', attrs).run();
  };

  const startDrag = (kind: 'first' | 'body' | 'left' | 'right') => (e: React.PointerEvent) => {
    if (!geo) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    setDrag(kind);
    const ruler = hRef.current!.getBoundingClientRect();
    const start = { firstPos, bodyPos, right };
    const move = (ev: PointerEvent) => {
      const cm = snap((ev.clientX - ruler.left - geo.x) / CM);
      const max = widthCm - 1;
      const clamp = (n: number) => Math.max(0, Math.min(max, n));
      if (kind === 'first') apply(clamp(cm), start.bodyPos);
      else if (kind === 'body') apply(start.firstPos, clamp(cm));
      else if (kind === 'left') {
        const d = clamp(cm) - start.bodyPos;
        apply(start.firstPos + d, start.bodyPos + d);
      } else apply(start.firstPos, start.bodyPos, snap(widthCm - cm));
    };
    const end = () => {
      setDrag(null);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      editor.commands.focus();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };

  const marker = (
    kind: 'first' | 'body' | 'left' | 'right',
    posPx: number,
    label: string,
    shape: ReactNode,
    top: number,
  ) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      title={label}
      onPointerDown={startDrag(kind)}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute z-10 flex cursor-ew-resize items-center justify-center text-primary hover:text-primary/70"
      style={{ left: posPx - 6, top, width: 12, height: 8, touchAction: 'none' }}
    >
      {shape}
    </button>
  );

  const down = (
    <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden>
      <path d="M0 0h10L5 7z" fill="currentColor" />
    </svg>
  );
  const up = (
    <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden>
      <path d="M0 7h10L5 0z" fill="currentColor" />
    </svg>
  );
  const box = (
    <svg width="10" height="5" viewBox="0 0 10 5" aria-hidden>
      <rect x="0.5" y="0.5" width="9" height="4" fill="none" stroke="currentColor" />
    </svg>
  );

  const pos = (cm: number) => (geo ? geo.x + cm * CM : 0);

  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] grid-rows-[1.5rem_auto]">
      <div className="border-r border-b border-border bg-muted/50" aria-hidden />
      <div
        ref={hRef}
        className="relative h-6 overflow-hidden border-b border-border bg-muted/50"
        role="group"
        aria-label="Régua horizontal (recuos do parágrafo, em cm)"
      >
        {geo && (
          <>
            <div
              className="absolute inset-y-[4px] bg-background"
              style={{ left: geo.x, width: geo.w }}
            />
            <div className="absolute inset-y-0" style={{ left: geo.x, width: geo.w }}>
              <Ticks length={geo.w} />
            </div>
            {marker('first', pos(firstPos), 'Recuo da primeira linha', down, 0)}
            {marker('body', pos(bodyPos), 'Recuo deslocado', up, 8)}
            {marker('left', pos(bodyPos), 'Recuo à esquerda', box, 16)}
            {marker('right', pos(widthCm - right), 'Recuo à direita', up, 8)}
          </>
        )}
      </div>
      <div
        ref={vRef}
        className="relative w-5 overflow-hidden border-r border-border bg-muted/50"
        role="img"
        aria-label="Régua vertical, em cm"
      >
        {geo && (
          <>
            <div
              className="absolute inset-x-[3px] bg-background"
              style={{ top: geo.y, height: geo.h }}
            />
            <div className="absolute inset-x-0" style={{ top: geo.y, height: geo.h }}>
              <Ticks length={geo.h} vertical />
            </div>
          </>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
