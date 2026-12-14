import { cn } from '@marandu/ui';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import type { Mark } from '@tiptap/pm/model';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AArrowDown,
  AArrowUp,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpDown,
  Bold,
  ChevronDown,
  ClipboardPaste,
  Copy,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Minus,
  PaintBucket,
  Paintbrush,
  Pilcrow,
  Redo2,
  RemoveFormatting,
  Scissors,
  SeparatorHorizontal,
  SquareDashed,
  SquareArrowOutDownRight,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table as TableIcon,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  profileCss,
  useActiveStyles,
  type StyleKey,
  type TextStyleDef,
} from '../lib/style-profiles';
import { Link } from 'react-router';
import { textToEditorHtml } from '../lib/email-out';
import { ParagraphDialog } from './ParagraphDialog';
import { EditorRulers } from './EditorRulers';
import { FONT_GROUPS, toGmailFont } from '../lib/fonts';
import { changeCase, PageBreak, sortSelection, WordFormat, type PageLayout } from './editor-format';
import { AutoPagination, setPaginationPage } from './auto-pagination';

/** Fontes do editor (padrão, gratuitas e do sistema). */
export { FONT_GROUPS } from '../lib/fonts';

/** Tamanhos permitidos ao escrever: de 8 a 40 pontos (padrão 12). */
export const MIN_SIZE = 8;
export const MAX_SIZE = 40;
export const SIZES = [
  '8',
  '9',
  '10',
  '10,5',
  '11',
  '12',
  '13',
  '14',
  '16',
  '18',
  '20',
  '22',
  '24',
  '26',
  '28',
  '32',
  '36',
  '40',
];
const DEFAULT_SIZE = 12;
const MAX_IMAGE = 5 * 1024 * 1024;

const STANDARD_COLORS = [
  '#000000',
  '#404040',
  '#7F7F7F',
  '#BFBFBF',
  '#FFFFFF',
  '#1F3864',
  '#2F5496',
  '#833C0B',
  '#385723',
  '#7F6000',
  '#C00000',
  '#FF0000',
  '#FFC000',
  '#FFFF00',
  '#92D050',
  '#00B050',
  '#00B0F0',
  '#0070C0',
  '#002060',
  '#7030A0',
];
const HIGHLIGHT_COLORS = [
  '#FFFF00',
  '#00FF00',
  '#00FFFF',
  '#FF00FF',
  '#0000FF',
  '#FF0000',
  '#000080',
  '#008080',
  '#008000',
  '#800080',
  '#800000',
  '#808000',
  '#808080',
  '#C0C0C0',
  '#000000',
];

const keep = (e: { preventDefault: () => void }) => e.preventDefault();

function Tool({
  icon: Icon,
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  icon?: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={keep}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1 text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-35',
        active && 'bg-primary/15 text-primary',
      )}
    >
      {Icon ? <Icon className="size-[18px]" aria-hidden /> : children}
    </button>
  );
}

/** Botão com menu suspenso (a setinha ao lado das opções do Word). */
function Menu({
  label,
  trigger,
  children,
  wide,
}: {
  label: string;
  trigger?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', out);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', out);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative inline-flex">
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseDown={keep}
        onClick={() => {
          const r = ref.current?.getBoundingClientRect();
          setAlignRight(!!r && r.left + 270 > window.innerWidth);
          setOpen((o) => !o);
        }}
        className={cn(
          'inline-flex h-8 items-center justify-center gap-0.5 rounded-md px-1 hover:bg-accent',
          open && 'bg-accent',
        )}
      >
        {trigger}
        <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            'absolute top-full z-40 mt-1 max-h-[70vh] overflow-auto rounded-lg border border-border bg-background p-1 text-sm shadow-xl',
            alignRight ? 'right-0' : 'left-0',
            wide ? 'w-64' : 'min-w-48',
          )}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('[data-close]')) setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function Item({
  children,
  onClick,
  active,
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={!!active}
      data-close
      onMouseDown={keep}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-accent',
        active && 'font-semibold text-primary',
      )}
    >
      {children}
    </button>
  );
}

function Palette({
  colors,
  onPick,
  noneLabel,
  onNone,
  moreLabel,
}: {
  colors: string[];
  onPick: (c: string) => void;
  noneLabel: string;
  onNone: () => void;
  moreLabel?: string;
}) {
  return (
    <div className="space-y-1 p-1">
      <Item onClick={onNone}>{noneLabel}</Item>
      <div className="grid grid-cols-10 gap-1 px-1">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            data-close
            title={c}
            aria-label={`Cor ${c}`}
            onMouseDown={keep}
            onClick={() => onPick(c)}
            className="size-5 rounded-sm border border-black/20 hover:scale-110"
            style={{ background: c }}
          />
        ))}
      </div>
      {moreLabel && (
        <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-accent">
          <input
            type="color"
            className="size-5 cursor-pointer border-0 bg-transparent p-0"
            onChange={(e) => onPick(e.target.value)}
          />
          {moreLabel}
        </label>
      )}
    </div>
  );
}

function Section({
  title,
  children,
  onLaunch,
}: {
  title: string;
  children: ReactNode;
  /** Abre a janela completa do grupo (a setinha no canto, como no Word). */
  onLaunch?: () => void;
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className="flex flex-none flex-col justify-between border-r border-border/70 px-2.5 last:border-r-0"
    >
      <div className="flex flex-col justify-center gap-1">{children}</div>
      <div className="mt-1.5 flex items-center justify-center gap-1">
        <span className="hidden text-center text-[10px] tracking-wide text-muted-foreground @4xl:block">
          {title}
        </span>
        {onLaunch && (
          <button
            type="button"
            title={`${title}…`}
            aria-label={`Mais opções de ${title}`}
            onMouseDown={keep}
            onClick={onLaunch}
            className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <SquareArrowOutDownRight className="size-3" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-nowrap items-center gap-0.5">{children}</div>
);
const Sep = () => <span className="mx-0.5 h-6 w-px bg-border" aria-hidden />;

const STYLES = [
  { id: 'normal', label: 'Normal', key: 'corpo' },
  { id: 'nospace', label: 'Sem Espaçamento', key: 'corpo' },
  { id: 'h1', label: 'Título 1', key: 'titulo1' },
  { id: 'h2', label: 'Título 2', key: 'titulo2' },
  { id: 'h3', label: 'Título 3', key: 'titulo3' },
  { id: 'h4', label: 'Subtítulo 1', key: 'subtitulo1' },
  { id: 'h5', label: 'Subtítulo 2', key: 'subtitulo2' },
  { id: 'h6', label: 'Subtítulo 3', key: 'subtitulo3' },
  { id: 'destaque', label: 'Texto destacado', key: 'destaque' },
  { id: 'quote', label: 'Citação', key: 'corpo' },
] as const satisfies readonly { id: string; label: string; key: StyleKey }[];
type StyleId = (typeof STYLES)[number]['id'];

/** Amostra do estilo na galeria (tamanho reduzido para caber). */
function previewStyle(d: TextStyleDef, id: StyleId): CSSProperties {
  return {
    fontFamily: d.font,
    fontSize: `${Math.min(Math.max(d.size * 1.05, 11), 18)}px`,
    fontWeight: d.bold ? 700 : 400,
    fontStyle: d.italic || id === 'quote' ? 'italic' : 'normal',
    textDecoration: d.underline ? 'underline' : 'none',
    textTransform: d.caps ? 'uppercase' : 'none',
    color: id === 'quote' ? '#555555' : d.color,
    background: d.background || 'transparent',
    letterSpacing: id === 'nospace' ? '-0.3px' : undefined,
  };
}

function currentStyle(e: Editor): StyleId {
  if (e.isActive('blockquote')) return 'quote';
  for (const l of [1, 2, 3, 4, 5, 6] as const)
    if (e.isActive('heading', { level: l })) return `h${l}`;
  const p = e.getAttributes('paragraph') as { spaceAfter?: string | null; estilo?: string | null };
  if (p.estilo === 'destaque') return 'destaque';
  return p.spaceAfter === '0' ? 'nospace' : 'normal';
}

function Ribbon({
  showRuler,
  setShowRuler,
  styles,
  editor,
  showMarks,
  setShowMarks,
  painter,
  setPainter,
  page,
  onPageChange,
}: {
  page?: PageLayout;
  onPageChange?: (p: PageLayout) => void;
  showRuler?: boolean;
  setShowRuler?: (v: boolean) => void;
  styles: Record<StyleKey, TextStyleDef>;
  editor: Editor;
  showMarks: boolean;
  setShowMarks: (v: boolean) => void;
  painter: Mark[] | null;
  setPainter: (m: Mark[] | null) => void;
}) {
  const [tab, setTab] = useState<'inicio' | 'inserir' | 'layout'>('inicio');
  const imgRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [paraOpen, setParaOpen] = useState(false);
  const [fontColor, setFontColor] = useState('#C00000');
  const [hlColor, setHlColor] = useState('#FFFF00');
  const [shade, setShade] = useState('#D9E2F3');
  const [grid, setGrid] = useState<[number, number]>([0, 0]);

  const c = () => editor.chain().focus();
  const ts = editor.getAttributes('textStyle') as {
    fontFamily?: string;
    fontSize?: string;
    color?: string;
    effect?: string;
    underlineStyle?: string;
  };
  const para = editor.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph') as {
    lineHeight?: string | null;
    indent?: number;
    border?: string | null;
  };
  const family = ts.fontFamily ? toGmailFont(ts.fontFamily) : '';
  const blockSize = styles[STYLES.find((x) => x.id === currentStyle(editor))?.key ?? 'corpo'].size;
  const size = Number(ts.fontSize?.replace('pt', '')) || blockSize || DEFAULT_SIZE;
  // Texto digitado no tamanho da fonte (null = mostra o tamanho atual do texto).
  const [typed, setTyped] = useState<string | null>(null);
  const sizeText = typed ?? String(size).replace('.', ',');
  const setSizeText = setTyped;
  const inList = editor.isActive('bulletList') || editor.isActive('orderedList');
  const inTable = editor.isActive('table');

  const setPara = (attrs: Record<string, unknown>) =>
    c().updateAttributes('paragraph', attrs).updateAttributes('heading', attrs).run();
  const setSize = (n: number) => {
    if (!Number.isFinite(n)) return;
    const v = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n * 2) / 2));
    c().setFontSize(`${v}pt`).run();
    setTyped(null);
  };
  const step = (dir: 1 | -1) => {
    const list = SIZES.map((x) => Number(x.replace(',', '.')));
    const next =
      dir > 0
        ? (list.find((s) => s > size) ?? MAX_SIZE)
        : ([...list].reverse().find((s) => s < size) ?? MIN_SIZE);
    setSize(next);
  };
  const say = (t: string) => {
    setNotice(t);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const insertImage = (file: File) => {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type))
      return say('Use imagens PNG, JPG, GIF ou WEBP.');
    if (file.size > MAX_IMAGE) return say('Imagem grande demais (máximo 5 MB).');
    const r = new FileReader();
    r.onload = () =>
      c()
        .setImage({ src: String(r.result), alt: file.name })
        .run();
    r.readAsDataURL(file);
  };

  const paste = async (plain: boolean) => {
    try {
      if (!plain && navigator.clipboard.read) {
        for (const item of await navigator.clipboard.read()) {
          if (item.types.includes('text/html')) {
            c()
              .insertContent(await (await item.getType('text/html')).text())
              .run();
            return;
          }
          const img = item.types.find((t) => t.startsWith('image/'));
          if (img) {
            const blob = await item.getType(img);
            insertImage(new File([blob], 'imagem', { type: img }));
            return;
          }
        }
      }
      const text = await navigator.clipboard.readText();
      if (text) c().insertContent(textToEditorHtml(text)).run();
    } catch {
      say('Não foi possível ler a área de transferência. Use Ctrl+V (⌘V no Mac).');
    }
  };
  const clip = (cmd: 'cut' | 'copy') => {
    editor.view.focus();
    if (editor.state.selection.empty) return say('Selecione o texto primeiro.');
    document.execCommand(cmd);
  };

  const applyLink = () => {
    const url = href.trim();
    if (!url) c().extendMarkRange('link').unsetLink().run();
    else {
      const full = /^(https?:|mailto:)/i.test(url)
        ? url
        : url.includes('@')
          ? `mailto:${url}`
          : `https://${url}`;
      c().extendMarkRange('link').setLink({ href: full }).run();
    }
    setLinkOpen(false);
  };

  const applyStyle = (id: StyleId) => {
    // Trocar o estilo mantém o alinhamento e o recuo do parágrafo.
    const keepAttrs = editor.getAttributes(
      editor.isActive('heading') ? 'heading' : 'paragraph',
    ) as {
      textAlign?: string | null;
      indent?: number;
    };
    const chain = c();
    if (id !== 'quote' && editor.isActive('blockquote')) chain.lift('blockquote');
    if (id === 'normal' || id === 'nospace' || id === 'destaque') chain.setParagraph();
    if (/^h[1-6]$/.test(id)) chain.setHeading({ level: Number(id[1]) as 1 | 2 | 3 | 4 | 5 | 6 });
    if (id === 'quote' && !editor.isActive('blockquote')) chain.setParagraph().setBlockquote();
    chain.run();
    const base = {
      textAlign: keepAttrs.textAlign ?? null,
      indent: keepAttrs.indent ?? 0,
      estilo: id === 'destaque' ? 'destaque' : null,
    };
    if (id === 'nospace') setPara({ ...base, spaceAfter: '0', lineHeight: '1' });
    else setPara({ ...base, spaceAfter: null, lineHeight: null });
  };

  const select = 'h-8 rounded-md border border-input bg-background px-1.5 text-sm';
  const tabBtn = (id: typeof tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onMouseDown={keep}
      onClick={() => setTab(id)}
      className={cn(
        '-mb-px h-9 border-b-2 px-3 text-xs font-semibold transition-colors',
        tab === id
          ? 'border-primary text-primary'
          : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="@container sticky top-0 z-20 rounded-t-lg border-b border-border bg-card/95 shadow-sm backdrop-blur">
      <div
        className="flex h-9 items-center gap-1 rounded-t-lg border-b border-border bg-muted/60 px-2"
        role="tablist"
        aria-label="Faixa de opções"
      >
        <Tool
          icon={Undo2}
          label="Desfazer (Ctrl+Z)"
          disabled={!editor.can().undo()}
          onClick={() => c().undo().run()}
        />
        <Tool
          icon={Redo2}
          label="Refazer (Ctrl+Y)"
          disabled={!editor.can().redo()}
          onClick={() => c().redo().run()}
        />
        <Sep />
        {tabBtn('inicio', 'Página Inicial')}
        {tabBtn('inserir', 'Inserir')}
        {onPageChange && tabBtn('layout', 'Layout')}
        {setShowRuler && (
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 px-2 text-xs text-muted-foreground select-none hover:text-foreground">
            <input
              type="checkbox"
              className="size-3.5 accent-primary"
              checked={!!showRuler}
              onChange={(e) => setShowRuler(e.target.checked)}
            />
            Régua
          </label>
        )}
      </div>

      {tab === 'inicio' ? (
        <div
          role="toolbar"
          aria-label="Página Inicial"
          className="flex flex-wrap items-stretch gap-y-2 px-1 py-2"
        >
          <Section title="Área de Transferência">
            <div className="flex items-center gap-1">
              <Menu
                label="Colar"
                trigger={
                  <span className="flex flex-col items-center px-1 text-xs">
                    <ClipboardPaste className="size-6 text-primary" aria-hidden />
                    <span className="hidden @3xl:inline">Colar</span>
                  </span>
                }
              >
                <Item onClick={() => void paste(false)}>Colar (manter formatação)</Item>
                <Item onClick={() => void paste(true)}>Colar somente texto</Item>
              </Menu>
              <div className="flex flex-col">
                <Tool icon={Scissors} label="Recortar (Ctrl+X)" onClick={() => clip('cut')} />
                <Tool icon={Copy} label="Copiar (Ctrl+C)" onClick={() => clip('copy')} />
                <Tool
                  icon={Paintbrush}
                  label={
                    painter
                      ? 'Pincel ativo: selecione o texto que vai receber a formatação'
                      : 'Pincel de Formatação'
                  }
                  active={!!painter}
                  onClick={() =>
                    setPainter(painter ? null : [...editor.state.selection.$from.marks()])
                  }
                />
              </div>
            </div>
          </Section>

          <Section title="Fonte">
            <Row>
              <select
                aria-label="Fonte"
                className={cn(select, 'w-32 @4xl:w-44')}
                value={family}
                style={family ? { fontFamily: family } : undefined}
                onChange={(e) =>
                  e.target.value
                    ? c().setFontFamily(e.target.value).run()
                    : c().unsetFontFamily().run()
                }
              >
                <option value="">Fonte do estilo</option>
                {FONT_GROUPS.map(([group, fonts]) => (
                  <optgroup key={group} label={group}>
                    {fonts.map((f) => (
                      <option key={f.name} value={f.stack} style={{ fontFamily: f.stack }}>
                        {f.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <input
                aria-label="Tamanho da fonte"
                list="marandu-sizes"
                title="Tamanho da fonte: de 8 a 40"
                inputMode="decimal"
                className={cn(select, 'w-14')}
                value={sizeText}
                onChange={(e) => {
                  setSizeText(e.target.value);
                  if (SIZES.includes(e.target.value)) {
                    setSize(Number(e.target.value.replace(',', '.')));
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setSize(Number(sizeText.replace(',', '.')));
                    setTyped(null);
                  }
                }}
                onBlur={() => {
                  const n = Number(sizeText.replace(',', '.'));
                  if (n && n !== size) setSize(n);
                  setTyped(null);
                }}
              />
              <datalist id="marandu-sizes">
                {SIZES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <Tool icon={AArrowUp} label="Aumentar Fonte" onClick={() => step(1)} />
              <Tool icon={AArrowDown} label="Diminuir Fonte" onClick={() => step(-1)} />
              <Sep />
              <Menu
                label="Maiúsculas e Minúsculas"
                trigger={<span className="px-0.5 text-sm">Aa</span>}
              >
                <Item onClick={() => changeCase(editor, 'sentence')}>
                  Primeira letra da frase em maiúscula.
                </Item>
                <Item onClick={() => changeCase(editor, 'lower')}>minúsculas</Item>
                <Item onClick={() => changeCase(editor, 'upper')}>MAIÚSCULAS</Item>
                <Item onClick={() => changeCase(editor, 'title')}>
                  Colocar Cada Palavra em Maiúscula
                </Item>
                <Item onClick={() => changeCase(editor, 'toggle')}>aLTERNAR mAIÚSC./mINÚSC.</Item>
              </Menu>
              <Tool
                icon={RemoveFormatting}
                label="Limpar Toda a Formatação"
                onClick={() => c().unsetAllMarks().clearNodes().run()}
              />
            </Row>
            <Row>
              <Tool
                label="Negrito (Ctrl+N / Ctrl+B)"
                active={editor.isActive('bold')}
                onClick={() => c().toggleBold().run()}
              >
                <Bold className="size-[18px]" aria-hidden />
              </Tool>
              <Tool
                icon={Italic}
                label="Itálico (Ctrl+I)"
                active={editor.isActive('italic')}
                onClick={() => c().toggleItalic().run()}
              />
              <Tool
                icon={Underline}
                label="Sublinhado (Ctrl+S / Ctrl+U)"
                active={editor.isActive('underline') || !!ts.underlineStyle}
                onClick={() =>
                  ts.underlineStyle
                    ? c().setMark('textStyle', { underlineStyle: null }).run()
                    : c().toggleUnderline().run()
                }
              />
              <Menu label="Estilo do sublinhado">
                <Item
                  onClick={() =>
                    c().setMark('textStyle', { underlineStyle: null }).setUnderline().run()
                  }
                >
                  <span className="underline">Simples</span>
                </Item>
                {(
                  [
                    ['duplo', 'Duplo', 'underline double'],
                    ['grosso', 'Grosso', 'underline'],
                    ['pontilhado', 'Pontilhado', 'underline dotted'],
                    ['tracejado', 'Tracejado', 'underline dashed'],
                    ['ondulado', 'Ondulado', 'underline wavy'],
                  ] as const
                ).map(([v, label, deco]) => (
                  <Item
                    key={v}
                    active={ts.underlineStyle === v}
                    onClick={() =>
                      c().unsetUnderline().setMark('textStyle', { underlineStyle: v }).run()
                    }
                  >
                    <span
                      style={{
                        textDecoration: deco,
                        textDecorationThickness: v === 'grosso' ? 2 : undefined,
                      }}
                    >
                      {label}
                    </span>
                  </Item>
                ))}
              </Menu>
              <Tool
                icon={Strikethrough}
                label="Tachado"
                active={editor.isActive('strike')}
                onClick={() => c().toggleStrike().run()}
              />
              <Tool
                icon={SubIcon}
                label="Subscrito (Ctrl+,)"
                active={editor.isActive('subscript')}
                onClick={() => c().toggleSubscript().run()}
              />
              <Tool
                icon={SupIcon}
                label="Sobrescrito (Ctrl+.)"
                active={editor.isActive('superscript')}
                onClick={() => c().toggleSuperscript().run()}
              />
              <Sep />
              <Menu
                label="Efeitos de Texto"
                trigger={
                  <span
                    className="text-lg leading-none font-bold text-[#2F5496]"
                    style={{ textShadow: '1px 1px 1px rgba(0,0,0,.35)' }}
                  >
                    A
                  </span>
                }
              >
                <Item
                  active={!ts.effect}
                  onClick={() => c().setMark('textStyle', { effect: null }).run()}
                >
                  Sem efeito
                </Item>
                {(
                  [
                    ['sombra', 'Sombra', { textShadow: '1px 1px 2px rgba(0,0,0,.45)' }],
                    ['contorno', 'Contorno', { WebkitTextStroke: '0.6px #000' }],
                    ['brilho', 'Brilho', { textShadow: '0 0 4px #ffd54f,0 0 8px #ffd54f' }],
                    [
                      'relevo',
                      'Relevo',
                      { textShadow: '1px 1px 0 #fff,-1px -1px 0 rgba(0,0,0,.35)' },
                    ],
                  ] as const
                ).map(([v, label, st]) => (
                  <Item
                    key={v}
                    active={ts.effect === v}
                    onClick={() => c().setMark('textStyle', { effect: v }).run()}
                  >
                    <span className="font-semibold" style={st}>
                      {label}
                    </span>
                  </Item>
                ))}
              </Menu>
              <Tool
                label="Cor do Realce do Texto"
                active={editor.isActive('highlight')}
                onClick={() => c().toggleHighlight({ color: hlColor }).run()}
              >
                <span className="flex flex-col items-center leading-none">
                  <span className="text-xs font-semibold">ab</span>
                  <span className="mt-0.5 h-1 w-4" style={{ background: hlColor }} />
                </span>
              </Tool>
              <Menu label="Escolher cor do realce">
                <Palette
                  colors={HIGHLIGHT_COLORS}
                  noneLabel="Sem cor"
                  onNone={() => c().unsetHighlight().run()}
                  onPick={(col) => {
                    setHlColor(col);
                    c().setHighlight({ color: col }).run();
                  }}
                />
              </Menu>
              <Tool label="Cor da Fonte" onClick={() => c().setColor(fontColor).run()}>
                <span className="flex flex-col items-center leading-none">
                  <span className="text-sm font-bold">A</span>
                  <span className="mt-0.5 h-1 w-4" style={{ background: fontColor }} />
                </span>
              </Tool>
              <Menu label="Escolher cor da fonte">
                <Palette
                  colors={STANDARD_COLORS}
                  noneLabel="Automática"
                  onNone={() => c().unsetColor().run()}
                  moreLabel="Mais Cores…"
                  onPick={(col) => {
                    setFontColor(col);
                    c().setColor(col).run();
                  }}
                />
              </Menu>
            </Row>
          </Section>

          <Section title="Parágrafo" onLaunch={() => setParaOpen(true)}>
            <Row>
              <Tool
                icon={List}
                label="Marcadores"
                active={editor.isActive('bulletList')}
                onClick={() => c().toggleBulletList().run()}
              />
              <Menu label="Biblioteca de Marcadores">
                {(
                  [
                    ['disc', '●  Círculo cheio'],
                    ['circle', '○  Círculo vazio'],
                    ['square', '■  Quadrado'],
                  ] as const
                ).map(([v, label]) => (
                  <Item
                    key={v}
                    onClick={() => {
                      if (!editor.isActive('bulletList')) c().toggleBulletList().run();
                      c().updateAttributes('bulletList', { listStyle: v }).run();
                    }}
                  >
                    {label}
                  </Item>
                ))}
              </Menu>
              <Tool
                icon={ListOrdered}
                label="Numeração"
                active={editor.isActive('orderedList')}
                onClick={() => c().toggleOrderedList().run()}
              />
              <Menu label="Biblioteca de Numeração">
                {(
                  [
                    ['decimal', '1.  2.  3.'],
                    ['lower-alpha', 'a.  b.  c.'],
                    ['upper-alpha', 'A.  B.  C.'],
                    ['lower-roman', 'i.  ii.  iii.'],
                    ['upper-roman', 'I.  II.  III.'],
                  ] as const
                ).map(([v, label]) => (
                  <Item
                    key={v}
                    onClick={() => {
                      if (!editor.isActive('orderedList')) c().toggleOrderedList().run();
                      c().updateAttributes('orderedList', { listStyle: v }).run();
                    }}
                  >
                    {label}
                  </Item>
                ))}
              </Menu>
              <Menu
                label="Lista de Vários Níveis"
                trigger={<ListTree className="size-[18px]" aria-hidden />}
              >
                <Item
                  onClick={() => {
                    if (!editor.isActive('orderedList')) c().toggleOrderedList().run();
                    c().updateAttributes('orderedList', { listStyle: null }).run();
                  }}
                >
                  1. → a. → i. (numerada)
                </Item>
                <Item
                  onClick={() => {
                    if (!editor.isActive('bulletList')) c().toggleBulletList().run();
                    c().updateAttributes('bulletList', { listStyle: null }).run();
                  }}
                >
                  ● → ○ → ■ (marcadores)
                </Item>
                <p className="px-2 py-1 text-xs text-muted-foreground">
                  Use Tab para descer um nível e Shift+Tab para subir.
                </p>
              </Menu>
              <Sep />
              <Tool
                icon={IndentDecrease}
                label="Diminuir Recuo"
                onClick={() =>
                  inList
                    ? c().liftListItem('listItem').run()
                    : setPara({
                        indent: Math.max(0, Math.round(((para.indent ?? 0) - 1.25) * 100) / 100),
                      })
                }
              />
              <Tool
                icon={IndentIncrease}
                label="Aumentar Recuo"
                onClick={() =>
                  inList
                    ? c().sinkListItem('listItem').run()
                    : setPara({
                        indent: Math.min(15, Math.round(((para.indent ?? 0) + 1.25) * 100) / 100),
                      })
                }
              />
              <Sep />
              <Menu
                label="Classificar"
                trigger={<ArrowDownAZ className="size-[18px]" aria-hidden />}
              >
                <Item
                  onClick={() =>
                    sortSelection(editor, false) ||
                    say('Selecione os parágrafos (ou clique numa lista) para classificar.')
                  }
                >
                  Crescente (A → Z)
                </Item>
                <Item
                  onClick={() =>
                    sortSelection(editor, true) ||
                    say('Selecione os parágrafos (ou clique numa lista) para classificar.')
                  }
                >
                  Decrescente (Z → A)
                </Item>
              </Menu>
              <Tool
                icon={Pilcrow}
                label="Mostrar Tudo (marcas de parágrafo)"
                active={showMarks}
                onClick={() => setShowMarks(!showMarks)}
              />
            </Row>
            <Row>
              <Tool
                icon={AlignLeft}
                label="Alinhar à Esquerda"
                active={editor.isActive({ textAlign: 'left' })}
                onClick={() => c().setTextAlign('left').run()}
              />
              <Tool
                icon={AlignCenter}
                label="Centralizar"
                active={editor.isActive({ textAlign: 'center' })}
                onClick={() => c().setTextAlign('center').run()}
              />
              <Tool
                icon={AlignRight}
                label="Alinhar à Direita"
                active={editor.isActive({ textAlign: 'right' })}
                onClick={() => c().setTextAlign('right').run()}
              />
              <Tool
                icon={AlignJustify}
                label="Justificar"
                active={editor.isActive({ textAlign: 'justify' })}
                onClick={() => c().setTextAlign('justify').run()}
              />
              <Sep />
              <Menu
                label="Espaçamento de Linha e Parágrafo"
                trigger={<ArrowUpDown className="size-[18px]" aria-hidden />}
              >
                {['1.0', '1.15', '1.5', '2.0', '2.5', '3.0'].map((v) => (
                  <Item
                    key={v}
                    active={(para.lineHeight ?? '1.4') === String(Number(v))}
                    onClick={() => setPara({ lineHeight: String(Number(v)) })}
                  >
                    {v.replace('.', ',')}
                  </Item>
                ))}
                <div className="my-1 border-t border-border" />
                <Item onClick={() => setPara({ spaceAfter: '0' })}>
                  Remover espaço depois do parágrafo
                </Item>
                <Item onClick={() => setPara({ spaceAfter: null })}>
                  Adicionar espaço depois do parágrafo
                </Item>
                <Item onClick={() => setParaOpen(true)}>Opções de Espaçamento de Linha…</Item>
              </Menu>
              <Sep />
              <Tool label="Sombreamento" onClick={() => setPara({ shading: shade })}>
                <span className="flex flex-col items-center leading-none">
                  <PaintBucket className="size-4" aria-hidden />
                  <span className="mt-0.5 h-1 w-4" style={{ background: shade }} />
                </span>
              </Tool>
              <Menu label="Escolher cor do sombreamento">
                <Palette
                  colors={STANDARD_COLORS}
                  noneLabel="Sem Cor"
                  onNone={() => setPara({ shading: null })}
                  moreLabel="Mais Cores…"
                  onPick={(col) => {
                    setShade(col);
                    setPara({ shading: col });
                  }}
                />
              </Menu>
              <Menu label="Bordas" trigger={<SquareDashed className="size-[18px]" aria-hidden />}>
                {(
                  [
                    ['bottom', 'Borda Inferior'],
                    ['top', 'Borda Superior'],
                    ['left', 'Borda Esquerda'],
                    ['right', 'Borda Direita'],
                    ['box', 'Todas as Bordas'],
                  ] as const
                ).map(([v, label]) => (
                  <Item key={v} active={para.border === v} onClick={() => setPara({ border: v })}>
                    {label}
                  </Item>
                ))}
                <Item active={!para.border} onClick={() => setPara({ border: null })}>
                  Sem Borda
                </Item>
                <div className="my-1 border-t border-border" />
                <Item onClick={() => c().setHorizontalRule().run()}>Linha Horizontal</Item>
              </Menu>
            </Row>
          </Section>

          <Section title="Estilos">
            <select
              aria-label="Estilo"
              className={cn(select, 'w-40 @7xl:hidden')}
              value={currentStyle(editor)}
              onChange={(e) => applyStyle(e.target.value as StyleId)}
            >
              {STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="hidden flex-nowrap gap-1 @7xl:flex" role="listbox" aria-label="Estilos">
              {STYLES.map((s) => {
                const active = currentStyle(editor) === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    title={s.label}
                    onMouseDown={keep}
                    onClick={() => applyStyle(s.id)}
                    className={cn(
                      'flex h-[62px] w-[82px] flex-col items-center justify-between rounded-md border bg-background px-1 py-1.5 transition-colors hover:border-primary/60 hover:bg-accent/40',
                      active ? 'border-primary ring-1 ring-primary' : 'border-border',
                    )}
                  >
                    <span
                      className="max-w-full truncate px-0.5"
                      style={previewStyle(styles[s.key], s.id)}
                    >
                      AaBbCc
                    </span>
                    <span className="w-full truncate text-center text-[10px]">{s.label}</span>
                  </button>
                );
              })}
            </div>
            <Link
              to="/configuracoes#estilos"
              className="mt-1 text-center text-[11px] text-primary underline-offset-2 hover:underline"
            >
              Editar estilos…
            </Link>
          </Section>
        </div>
      ) : tab === 'layout' && onPageChange ? (
        <div
          role="toolbar"
          aria-label="Layout"
          className="flex flex-wrap items-stretch gap-y-2 px-1 py-2"
        >
          <Section title="Configurar Página">
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Folha">
              {(
                [
                  ['livre', 'Livre', 'Largura do e-mail', 'h-6 w-8'],
                  ['a4-retrato', 'A4 Retrato', 'Folha A4 em pé (padrão)', 'h-8 w-6'],
                  ['a4-paisagem', 'A4 Paisagem', 'Folha A4 deitada', 'h-6 w-8'],
                ] as const
              ).map(([v, label, hint, shape]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={page === v}
                  title={hint}
                  onMouseDown={keep}
                  onClick={() => onPageChange(v)}
                  className={cn(
                    'flex h-[58px] w-20 flex-col items-center justify-between rounded-md border px-1 py-1 text-[11px]',
                    page === v
                      ? 'border-primary bg-primary/10 font-semibold text-primary'
                      : 'border-transparent hover:bg-accent',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 rounded-[2px] border-2 border-current bg-background',
                      shape,
                    )}
                    aria-hidden
                  />
                  {label}
                </button>
              ))}
            </div>
          </Section>
          <Section title="Quebras">
            <Tool
              label="Quebra de Página (Ctrl+Enter)"
              onClick={() => c().insertContent({ type: 'pageBreak' }).run()}
            >
              <span className="flex flex-col items-center px-1 text-xs">
                <SeparatorHorizontal className="size-6" aria-hidden />
                Quebra de Página
              </span>
            </Tool>
          </Section>
          <p className="max-w-xs self-center px-2 text-xs text-muted-foreground">
            Em A4, o e-mail sai com a largura da folha e, ao ser impresso, usa papel A4 na
            orientação escolhida. As linhas cinza mostram onde termina cada folha.
          </p>
        </div>
      ) : (
        <div
          role="toolbar"
          aria-label="Inserir"
          className="flex flex-wrap items-stretch gap-y-2 px-1 py-2"
        >
          <Section title="Tabelas">
            <Menu
              label="Tabela"
              wide
              trigger={
                <span className="flex flex-col items-center px-1 text-xs">
                  <TableIcon className="size-6" aria-hidden />
                  Tabela
                </span>
              }
            >
              <p className="px-1 pb-1 text-xs text-muted-foreground">
                {grid[0] ? `Tabela ${grid[1]}×${grid[0]}` : 'Escolha o tamanho'}
              </p>
              <div className="grid grid-cols-8 gap-0.5 p-1" onMouseLeave={() => setGrid([0, 0])}>
                {Array.from({ length: 48 }, (_, i) => {
                  const r = Math.floor(i / 8) + 1;
                  const col = (i % 8) + 1;
                  const on = r <= grid[0] && col <= grid[1];
                  return (
                    <button
                      key={i}
                      type="button"
                      data-close
                      aria-label={`${col} colunas por ${r} linhas`}
                      onMouseDown={keep}
                      onMouseEnter={() => setGrid([r, col])}
                      onFocus={() => setGrid([r, col])}
                      onClick={() =>
                        c().insertTable({ rows: r, cols: col, withHeaderRow: false }).run()
                      }
                      className={cn(
                        'size-6 border',
                        on ? 'border-primary bg-primary/25' : 'border-border bg-background',
                      )}
                    />
                  );
                })}
              </div>
            </Menu>
          </Section>
          <Section title="Ilustrações">
            <Tool label="Imagens" onClick={() => imgRef.current?.click()}>
              <span className="flex flex-col items-center px-1 text-xs">
                <ImagePlus className="size-6" aria-hidden />
                Imagens
              </span>
            </Tool>
          </Section>
          <Section title="Links">
            <Tool
              label="Link (Ctrl+K)"
              active={editor.isActive('link')}
              onClick={() => {
                setHref((editor.getAttributes('link') as { href?: string }).href ?? '');
                setLinkOpen((o) => !o);
              }}
            >
              <span className="flex flex-col items-center px-1 text-xs">
                <Link2 className="size-6" aria-hidden />
                Link
              </span>
            </Tool>
          </Section>
          <Section title="Páginas">
            <Tool
              label="Quebra de Página (Ctrl+Enter)"
              onClick={() => c().insertContent({ type: 'pageBreak' }).run()}
            >
              <span className="flex flex-col items-center px-1 text-xs">
                <SeparatorHorizontal className="size-6" aria-hidden />
                Quebra de Página
              </span>
            </Tool>
          </Section>
          <Section title="Texto">
            <Tool label="Linha Horizontal" onClick={() => c().setHorizontalRule().run()}>
              <span className="flex flex-col items-center px-1 text-xs">
                <Minus className="size-6" aria-hidden />
                Linha
              </span>
            </Tool>
          </Section>
        </div>
      )}
      <input
        ref={imgRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) insertImage(f);
          e.target.value = '';
        }}
      />

      {inTable && (
        <div
          role="toolbar"
          aria-label="Tabela"
          className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-1 text-xs"
        >
          <span className="font-medium text-muted-foreground">Layout da tabela:</span>
          {(
            [
              ['Inserir acima', () => c().addRowBefore().run()],
              ['Inserir abaixo', () => c().addRowAfter().run()],
              ['Inserir à esquerda', () => c().addColumnBefore().run()],
              ['Inserir à direita', () => c().addColumnAfter().run()],
              ['Excluir linha', () => c().deleteRow().run()],
              ['Excluir coluna', () => c().deleteColumn().run()],
              ['Mesclar/dividir células', () => c().mergeOrSplit().run()],
              ['Linha de cabeçalho', () => c().toggleHeaderRow().run()],
              ['Excluir tabela', () => c().deleteTable().run()],
            ] as [string, () => void][]
          ).map(([label, fn]) => (
            <button
              key={label}
              type="button"
              onMouseDown={keep}
              onClick={fn}
              className="rounded border border-border bg-background px-2 py-0.5 hover:bg-accent"
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {linkOpen && (
        <form
          className="flex flex-wrap items-center gap-2 border-t border-border px-2 py-1.5 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            applyLink();
          }}
        >
          <label htmlFor="link-url" className="text-xs font-medium">
            Endereço do link
          </label>
          <input
            id="link-url"
            autoFocus
            className="h-8 min-w-60 flex-1 rounded-md border border-input bg-background px-2"
            placeholder="https://… ou e-mail"
            value={href}
            onChange={(e) => setHref(e.target.value)}
          />
          <button
            type="submit"
            className="rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
          >
            {href.trim() ? 'Aplicar' : 'Remover link'}
          </button>
          <button type="button" className="text-xs underline" onClick={() => setLinkOpen(false)}>
            Cancelar
          </button>
        </form>
      )}
      {notice && (
        <p
          role="status"
          className="border-t border-border px-2 py-1 text-xs text-amber-700 dark:text-amber-300"
        >
          {notice}
        </p>
      )}
      {paraOpen && (
        <ParagraphDialog
          editor={editor}
          base={styles[STYLES.find((x) => x.id === currentStyle(editor))?.key ?? 'corpo']}
          onClose={() => setParaOpen(false)}
        />
      )}
    </div>
  );
}

/** Editor de mensagem no estilo Word (Página Inicial e Inserir). */
export function RichEditor({
  initialHtml,
  onChange,
  label = 'Mensagem',
  placeholder = 'Escreva sua mensagem…',
  compact = false,
  page,
  onPageChange,
}: {
  /** Folha: livre (padrão do e-mail) ou A4 retrato/paisagem. Sem isto, não há aba Layout. */
  page?: PageLayout;
  onPageChange?: (p: PageLayout) => void;
  placeholder?: string;
  /** Altura menor (ex.: editor de assinatura). */
  compact?: boolean;
  /** Conteúdo inicial; quando muda (ex.: resposta carregada), substitui o texto. */
  initialHtml: string;
  onChange: (html: string) => void;
  label?: string;
}) {
  const [showMarks, setShowMarks] = useState(false);
  const [painter, setPainter] = useState<Mark[] | null>(null);
  const styles = useActiveStyles();
  // Régua: escolha de exibição guardada neste computador (não é dado pessoal).
  const [showRuler, setShowRuler] = useState(() => localStorage.getItem('marandu-regua') !== '0');
  const toggleRuler = (v: boolean) => {
    setShowRuler(v);
    localStorage.setItem('marandu-regua', v ? '1' : '0');
  };
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Subscript,
      Superscript,
      Image.configure({ allowBase64: true }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder }),
      WordFormat,
      PageBreak,
      AutoPagination,
    ],
    content: initialHtml,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        'aria-label': label,
        'aria-multiline': 'true',
        role: 'textbox',
        spellcheck: 'true',
        lang: 'pt-BR',
        class: cn(
          'marandu-editor px-5 py-4 focus:outline-none',
          compact ? 'min-h-40' : 'min-h-[50vh] sm:px-8 sm:py-6',
        ),
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  useEffect(() => {
    if (editor && initialHtml !== editor.getHTML())
      editor.commands.setContent(initialHtml, { emitUpdate: false });
  }, [initialHtml, editor]);

  // Quebra de página automática: só com a folha A4 (diz à extensão qual folha está em uso).
  useEffect(() => {
    if (editor) setPaginationPage(editor, page);
  }, [editor, page]);

  // Pincel de formatação: ao soltar o mouse sobre um trecho, copia a formatação guardada.
  useEffect(() => {
    if (!editor || !painter) return;
    const dom = editor.view.dom;
    const apply = () => {
      if (editor.state.selection.empty) return;
      const chain = editor.chain().focus().unsetAllMarks();
      for (const m of painter) chain.setMark(m.type.name, m.attrs);
      chain.run();
      setPainter(null);
    };
    dom.addEventListener('mouseup', apply);
    return () => dom.removeEventListener('mouseup', apply);
  }, [editor, painter]);

  if (!editor) return null;
  return (
    <div
      className={cn(
        'marandu-perfil max-w-full min-w-0 rounded-lg border border-input bg-background shadow-sm focus-within:border-primary/50',
        showMarks && 'show-marks',
        painter && 'painter-on',
      )}
    >
      <style>{profileCss(styles)}</style>
      <Ribbon
        styles={styles}
        editor={editor}
        {...(page && onPageChange ? { page, onPageChange } : {})}
        showMarks={showMarks}
        setShowMarks={setShowMarks}
        {...(compact ? {} : { showRuler, setShowRuler: toggleRuler })}
        painter={painter}
        setPainter={setPainter}
      />
      {(() => {
        const content =
          page && page !== 'livre' ? (
            <div className="overflow-x-auto bg-muted/60 px-3 py-6">
              <div className={page === 'a4-paisagem' ? 'folha-a4 paisagem' : 'folha-a4'}>
                <EditorContent editor={editor} />
              </div>
            </div>
          ) : (
            <EditorContent editor={editor} />
          );
        return showRuler && !compact ? (
          <EditorRulers editor={editor}>{content}</EditorRulers>
        ) : (
          content
        );
      })()}
    </div>
  );
}
