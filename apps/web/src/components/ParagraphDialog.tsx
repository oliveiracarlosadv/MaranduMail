import { Button } from '@marandu/ui';
import type { Editor } from '@tiptap/react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Align, TextStyleDef } from '../lib/style-profiles';

type Special = 'nenhum' | 'primeira' | 'deslocamento';
type Spacing = 'simples' | '1.5' | 'duplo' | 'minimo' | 'exato' | 'multiplos';

const SPACINGS: [Spacing, string][] = [
  ['simples', 'Simples'],
  ['1.5', '1,5 linhas'],
  ['duplo', 'Duplo'],
  ['minimo', 'Pelo menos'],
  ['exato', 'Exatamente'],
  ['multiplos', 'Múltiplos'],
];
const ALIGNS: [Align, string][] = [
  ['justify', 'Justificado'],
  ['left', 'Esquerda'],
  ['center', 'Centralizado'],
  ['right', 'Direita'],
];

interface ParaAttrs {
  textAlign?: string | null;
  indent?: number;
  indentRight?: number;
  firstLine?: number;
  spaceBefore?: string | null;
  spaceAfter?: string | null;
  lineHeight?: string | null;
  contextual?: boolean;
}

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const parse = (v: string, min: number, max: number) => {
  const n = Number(v.replace(',', '.').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

/** Campo numérico com unidade e setas (como no Word). */
function Spin({
  id,
  value,
  onChange,
  unit,
  step,
  min,
  max,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  step: number;
  min: number;
  max: number;
  disabled?: boolean;
}) {
  const bump = (d: number) => onChange(fmt(parse(value || '0', min, max) + d));
  return (
    <div className="flex items-center gap-1">
      <div className="relative">
        <input
          id={id}
          inputMode="decimal"
          disabled={disabled}
          className="h-8 w-24 rounded-md border border-input bg-background pr-8 pl-2 text-sm disabled:opacity-50"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => value !== '' && onChange(fmt(parse(value, min, max)))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              bump(step);
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              bump(-step);
            }
          }}
        />
        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground">
          {unit}
        </span>
      </div>
      <div className="flex flex-col">
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Aumentar"
          className="h-4 w-5 rounded-t border border-input text-[9px] leading-none hover:bg-accent"
          onClick={() => bump(step)}
        >
          ▲
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Diminuir"
          className="h-4 w-5 rounded-b border border-t-0 border-input text-[9px] leading-none hover:bg-accent"
          onClick={() => bump(-step)}
        >
          ▼
        </button>
      </div>
    </div>
  );
}

const Field = ({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) => (
  <div className="grid grid-cols-[6.5rem_auto] items-center gap-2">
    <label htmlFor={htmlFor} className="text-right text-sm">
      {label}
    </label>
    {children}
  </div>
);

/** Janela "Parágrafo": recuos, recuo especial, espaçamento e alinhamento. */
export function ParagraphDialog({
  editor,
  base,
  onClose,
}: {
  editor: Editor;
  /** Estilo do perfil para o parágrafo atual (valores quando o parágrafo não tem os seus). */
  base: TextStyleDef;
  onClose: () => void;
}) {
  const a = editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph') as ParaAttrs;
  const first = a.firstLine ?? base.indentFirst;
  const lh = a.lineHeight ?? String(base.lineHeight);
  const [mode, n] = lh.split(':');
  const initialSpacing: Spacing =
    mode === 'exato' || mode === 'minimo'
      ? mode
      : Number(lh) === 1 || Number(lh) === 1.15
        ? 'simples'
        : Number(lh) === 1.5
          ? '1.5'
          : Number(lh) === 2
            ? 'duplo'
            : 'multiplos';
  const [align, setAlign] = useState<string>(a.textAlign ?? base.align);
  const [left, setLeft] = useState(fmt(a.indent ?? base.indentLeft));
  const [right, setRight] = useState(fmt(a.indentRight ?? 0));
  const [special, setSpecial] = useState<Special>(
    first > 0 ? 'primeira' : first < 0 ? 'deslocamento' : 'nenhum',
  );
  const [by, setBy] = useState(fmt(Math.abs(first) || 1.25));
  const [before, setBefore] = useState(a.spaceBefore ?? String(base.spaceBefore));
  const [after, setAfter] = useState(a.spaceAfter ?? String(base.spaceAfter));
  const [spacing, setSpacing] = useState<Spacing>(initialSpacing);
  const [at, setAt] = useState(
    mode === 'exato' || mode === 'minimo'
      ? fmt(Number(n))
      : initialSpacing === 'multiplos'
        ? fmt(Number(lh))
        : '',
  );
  const [contextual, setContextual] = useState(!!a.contextual);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('select, input')?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const atEnabled = spacing === 'minimo' || spacing === 'exato' || spacing === 'multiplos';
  const atUnit = spacing === 'multiplos' ? 'li' : 'pt';

  const apply = () => {
    const byCm = parse(by, 0, 10);
    const lineHeight =
      spacing === 'simples'
        ? '1.15'
        : spacing === '1.5'
          ? '1.5'
          : spacing === 'duplo'
            ? '2'
            : spacing === 'multiplos'
              ? String(parse(at || '3', 0.5, 10))
              : `${spacing}:${parse(at || '12', 1, 200)}`;
    const attrs = {
      textAlign: align,
      indent: parse(left, 0, 15),
      indentRight: parse(right, 0, 15),
      firstLine: special === 'primeira' ? byCm : special === 'deslocamento' ? -byCm : 0,
      spaceBefore: String(parse(before, 0, 200)),
      spaceAfter: String(parse(after, 0, 200)),
      lineHeight,
      contextual,
    };
    editor
      .chain()
      .focus()
      .updateAttributes('paragraph', attrs)
      .updateAttributes('heading', attrs)
      .run();
    onClose();
  };

  const select = 'h-8 rounded-md border border-input bg-background px-2 text-sm';
  // Portal: a faixa de opções usa desfoque, que prenderia o "fixed" dentro dela.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="paragrafo-titulo"
        className="max-h-full w-full max-w-2xl overflow-auto rounded-xl border border-border bg-card p-5 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="paragrafo-titulo" className="text-base font-semibold">
            Parágrafo
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="rounded p-1 hover:bg-accent"
          >
            <X className="size-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
          className="space-y-4"
        >
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">Geral</legend>
            <Field label="Alinhamento:" htmlFor="par-alinhamento">
              <select
                id="par-alinhamento"
                className={`${select} w-44`}
                value={align}
                onChange={(e) => setAlign(e.target.value)}
              >
                {ALIGNS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </fieldset>
          <hr className="border-border" />
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">Recuo</legend>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <div className="space-y-2">
                <Field label="Esquerda:" htmlFor="par-esquerda">
                  <Spin
                    id="par-esquerda"
                    value={left}
                    onChange={setLeft}
                    unit="cm"
                    step={0.25}
                    min={0}
                    max={15}
                  />
                </Field>
                <Field label="Direita:" htmlFor="par-direita">
                  <Spin
                    id="par-direita"
                    value={right}
                    onChange={setRight}
                    unit="cm"
                    step={0.25}
                    min={0}
                    max={15}
                  />
                </Field>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start">
                <label htmlFor="par-especial" className="text-sm">
                  Especial:
                </label>
                <select
                  id="par-especial"
                  className={`${select} w-40`}
                  value={special}
                  onChange={(e) => setSpecial(e.target.value as Special)}
                >
                  <option value="nenhum">(nenhum)</option>
                  <option value="primeira">Primeira linha</option>
                  <option value="deslocamento">Deslocamento</option>
                </select>
                <label htmlFor="par-por" className="text-sm">
                  Por:
                </label>
                <Spin
                  id="par-por"
                  value={special === 'nenhum' ? '' : by}
                  onChange={setBy}
                  unit="cm"
                  step={0.25}
                  min={0}
                  max={10}
                  disabled={special === 'nenhum'}
                />
              </div>
            </div>
          </fieldset>
          <hr className="border-border" />
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">Espaçamento</legend>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <div className="space-y-2">
                <Field label="Antes:" htmlFor="par-antes">
                  <Spin
                    id="par-antes"
                    value={before}
                    onChange={setBefore}
                    unit="pt"
                    step={6}
                    min={0}
                    max={200}
                  />
                </Field>
                <Field label="Depois de:" htmlFor="par-depois">
                  <Spin
                    id="par-depois"
                    value={after}
                    onChange={setAfter}
                    unit="pt"
                    step={6}
                    min={0}
                    max={200}
                  />
                </Field>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start">
                <label htmlFor="par-espacamento" className="text-sm">
                  Espaçamento:
                </label>
                <select
                  id="par-espacamento"
                  className={`${select} w-36`}
                  value={spacing}
                  onChange={(e) => {
                    const v = e.target.value as Spacing;
                    setSpacing(v);
                    if (v === 'multiplos') setAt('3');
                    else if (v === 'minimo' || v === 'exato') setAt('12');
                    else setAt('');
                  }}
                >
                  {SPACINGS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <label htmlFor="par-em" className="text-sm">
                  Em:
                </label>
                <Spin
                  id="par-em"
                  value={atEnabled ? at : ''}
                  onChange={setAt}
                  unit={atUnit}
                  step={atUnit === 'pt' ? 1 : 0.5}
                  min={atUnit === 'pt' ? 1 : 0.5}
                  max={atUnit === 'pt' ? 200 : 10}
                  disabled={!atEnabled}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 pt-1 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={contextual}
                onChange={(e) => setContextual(e.target.checked)}
              />
              Não adicionar espaço entre parágrafos do mesmo estilo
            </label>
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit">OK</Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
