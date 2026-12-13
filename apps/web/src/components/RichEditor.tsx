import { cn } from '@marandu/ui';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table as TableIcon,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export const FONTS = [
  ['Arial', 'Arial, Helvetica, sans-serif'],
  ['Calibri', 'Calibri, Carlito, sans-serif'],
  ['Cambria', 'Cambria, Caladea, serif'],
  ['Courier New', '"Courier New", Courier, monospace'],
  ['Garamond', 'Garamond, "EB Garamond", serif'],
  ['Georgia', 'Georgia, serif'],
  ['Tahoma', 'Tahoma, Geneva, sans-serif'],
  ['Times New Roman', '"Times New Roman", Times, serif'],
  ['Trebuchet MS', '"Trebuchet MS", sans-serif'],
  ['Verdana', 'Verdana, Geneva, sans-serif'],
] as const;

export const SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '36', '48'];

const MAX_IMAGE = 5 * 1024 * 1024;

function Tool({
  icon: Icon,
  label,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-md text-foreground hover:bg-accent disabled:opacity-40',
        active && 'bg-primary/15 text-primary',
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

const Sep = () => <span className="mx-1 h-6 w-px bg-border" aria-hidden />;

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center">
      {children}
    </div>
  );
}

function blockValue(e: Editor): string {
  for (const l of [1, 2, 3] as const) if (e.isActive('heading', { level: l })) return `h${l}`;
  return 'p';
}

function Toolbar({ editor }: { editor: Editor }) {
  const imgRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ts = editor.getAttributes('textStyle') as {
    fontFamily?: string;
    fontSize?: string;
    color?: string;
  };
  const family = FONTS.find(([, v]) => v === ts.fontFamily)?.[1] ?? '';
  const size = ts.fontSize?.replace('pt', '') ?? '';
  const c = () => editor.chain().focus();
  const inTable = editor.isActive('table');

  const insertImage = (file: File) => {
    setError(null);
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type))
      return setError('Use imagens PNG, JPG, GIF ou WEBP.');
    if (file.size > MAX_IMAGE) return setError('Imagem grande demais (máximo 5 MB).');
    const r = new FileReader();
    r.onload = () =>
      c()
        .setImage({ src: String(r.result), alt: file.name })
        .run();
    r.readAsDataURL(file);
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

  const select = 'h-8 rounded-md border border-input bg-background px-1.5 text-sm';
  return (
    <div className="sticky top-0 z-10 border-b border-border bg-muted/60 backdrop-blur">
      <div
        role="toolbar"
        aria-label="Formatação"
        className="flex flex-wrap items-center gap-0.5 p-1.5"
      >
        <Group label="Desfazer e refazer">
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
        </Group>
        <Sep />
        <select
          aria-label="Estilo do parágrafo"
          className={cn(select, 'w-28')}
          value={blockValue(editor)}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'p') c().setParagraph().run();
            else
              c()
                .setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 })
                .run();
          }}
        >
          <option value="p">Normal</option>
          <option value="h1">Título 1</option>
          <option value="h2">Título 2</option>
          <option value="h3">Título 3</option>
        </select>
        <select
          aria-label="Fonte"
          className={cn(select, 'w-36')}
          value={family}
          onChange={(e) =>
            e.target.value ? c().setFontFamily(e.target.value).run() : c().unsetFontFamily().run()
          }
        >
          <option value="">Fonte padrão</option>
          {FONTS.map(([name, v]) => (
            <option key={name} value={v} style={{ fontFamily: v }}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Tamanho da fonte"
          className={cn(select, 'w-16')}
          value={size}
          onChange={(e) =>
            e.target.value
              ? c().setFontSize(`${e.target.value}pt`).run()
              : c().unsetFontSize().run()
          }
        >
          <option value="">11</option>
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <Sep />
        <Group label="Estilo do texto">
          <Tool
            icon={Bold}
            label="Negrito (Ctrl+B)"
            active={editor.isActive('bold')}
            onClick={() => c().toggleBold().run()}
          />
          <Tool
            icon={Italic}
            label="Itálico (Ctrl+I)"
            active={editor.isActive('italic')}
            onClick={() => c().toggleItalic().run()}
          />
          <Tool
            icon={Underline}
            label="Sublinhado (Ctrl+U)"
            active={editor.isActive('underline')}
            onClick={() => c().toggleUnderline().run()}
          />
          <Tool
            icon={Strikethrough}
            label="Tachado"
            active={editor.isActive('strike')}
            onClick={() => c().toggleStrike().run()}
          />
          <Tool
            icon={SubIcon}
            label="Subscrito"
            active={editor.isActive('subscript')}
            onClick={() => c().toggleSubscript().run()}
          />
          <Tool
            icon={SupIcon}
            label="Sobrescrito"
            active={editor.isActive('superscript')}
            onClick={() => c().toggleSuperscript().run()}
          />
        </Group>
        <label
          title="Cor do texto"
          className="relative inline-flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-accent"
        >
          <span
            className="text-sm font-bold"
            style={{ borderBottom: `3px solid ${ts.color ?? '#000000'}` }}
            aria-hidden
          >
            A
          </span>
          <input
            type="color"
            aria-label="Cor do texto"
            className="absolute inset-0 cursor-pointer opacity-0"
            value={ts.color?.startsWith('#') ? ts.color : '#000000'}
            onChange={(e) => c().setColor(e.target.value).run()}
          />
        </label>
        <label
          title="Cor de realce"
          className="relative inline-flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-accent"
        >
          <Highlighter className="size-4" aria-hidden />
          <input
            type="color"
            aria-label="Cor de realce"
            className="absolute inset-0 cursor-pointer opacity-0"
            defaultValue="#fff59d"
            onChange={(e) => c().setHighlight({ color: e.target.value }).run()}
          />
        </label>
        <Tool
          icon={RemoveFormatting}
          label="Limpar formatação"
          onClick={() => c().unsetAllMarks().clearNodes().run()}
        />
        <Sep />
        <Group label="Alinhamento">
          <Tool
            icon={AlignLeft}
            label="Alinhar à esquerda"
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
            label="Alinhar à direita"
            active={editor.isActive({ textAlign: 'right' })}
            onClick={() => c().setTextAlign('right').run()}
          />
          <Tool
            icon={AlignJustify}
            label="Justificar"
            active={editor.isActive({ textAlign: 'justify' })}
            onClick={() => c().setTextAlign('justify').run()}
          />
        </Group>
        <Sep />
        <Group label="Listas e recuo">
          <Tool
            icon={List}
            label="Lista com marcadores"
            active={editor.isActive('bulletList')}
            onClick={() => c().toggleBulletList().run()}
          />
          <Tool
            icon={ListOrdered}
            label="Lista numerada"
            active={editor.isActive('orderedList')}
            onClick={() => c().toggleOrderedList().run()}
          />
          <Tool
            icon={IndentDecrease}
            label="Diminuir recuo"
            disabled={!editor.can().liftListItem('listItem')}
            onClick={() => c().liftListItem('listItem').run()}
          />
          <Tool
            icon={IndentIncrease}
            label="Aumentar recuo"
            disabled={!editor.can().sinkListItem('listItem')}
            onClick={() => c().sinkListItem('listItem').run()}
          />
          <Tool
            icon={Quote}
            label="Citação"
            active={editor.isActive('blockquote')}
            onClick={() => c().toggleBlockquote().run()}
          />
        </Group>
        <Sep />
        <Group label="Inserir">
          <Tool
            icon={Link2}
            label="Link"
            active={editor.isActive('link')}
            onClick={() => {
              setHref((editor.getAttributes('link') as { href?: string }).href ?? '');
              setLinkOpen((o) => !o);
            }}
          />
          <Tool icon={ImagePlus} label="Imagem" onClick={() => imgRef.current?.click()} />
          <Tool
            icon={TableIcon}
            label="Tabela"
            active={inTable}
            onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          />
          <Tool
            icon={Minus}
            label="Linha horizontal"
            onClick={() => c().setHorizontalRule().run()}
          />
        </Group>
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
      </div>
      {inTable && (
        <div
          role="toolbar"
          aria-label="Tabela"
          className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-1 text-xs"
        >
          <span className="font-medium text-muted-foreground">Tabela:</span>
          {(
            [
              ['+ linha acima', () => c().addRowBefore().run()],
              ['+ linha abaixo', () => c().addRowAfter().run()],
              ['+ coluna à esquerda', () => c().addColumnBefore().run()],
              ['+ coluna à direita', () => c().addColumnAfter().run()],
              ['− linha', () => c().deleteRow().run()],
              ['− coluna', () => c().deleteColumn().run()],
              ['Mesclar/separar células', () => c().mergeOrSplit().run()],
              ['Excluir tabela', () => c().deleteTable().run()],
            ] as [string, () => void][]
          ).map(([label, fn]) => (
            <button
              key={label}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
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
      {error && (
        <p role="alert" className="border-t border-border px-2 py-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Editor de mensagem no estilo processador de texto. */
export function RichEditor({
  initialHtml,
  onChange,
  label = 'Mensagem',
}: {
  /** Conteúdo inicial; quando muda (ex.: resposta carregada), substitui o texto. */
  initialHtml: string;
  onChange: (html: string) => void;
  label?: string;
}) {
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
      Placeholder.configure({ placeholder: 'Escreva sua mensagem…' }),
    ],
    content: initialHtml,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        'aria-label': label,
        'aria-multiline': 'true',
        role: 'textbox',
        class: 'marandu-editor min-h-[45vh] p-4 focus:outline-none',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  useEffect(() => {
    if (editor && initialHtml !== editor.getHTML())
      editor.commands.setContent(initialHtml, { emitUpdate: false });
  }, [initialHtml, editor]);

  if (!editor) return null;
  return (
    <div className="overflow-hidden rounded-md border border-input bg-background">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
