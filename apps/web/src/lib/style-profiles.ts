import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { GMAIL_FONTS, toGmailFont } from './fonts';

export type StyleKey =
  | 'corpo'
  | 'titulo1'
  | 'titulo2'
  | 'titulo3'
  | 'subtitulo1'
  | 'subtitulo2'
  | 'subtitulo3'
  | 'destaque';

export const STYLE_KEYS: StyleKey[] = [
  'corpo',
  'titulo1',
  'titulo2',
  'titulo3',
  'subtitulo1',
  'subtitulo2',
  'subtitulo3',
  'destaque',
];

export const STYLE_LABEL: Record<StyleKey, string> = {
  corpo: 'Corpo do texto',
  titulo1: 'Título 1',
  titulo2: 'Título 2',
  titulo3: 'Título 3',
  subtitulo1: 'Subtítulo 1',
  subtitulo2: 'Subtítulo 2',
  subtitulo3: 'Subtítulo 3',
  destaque: 'Texto destacado',
};

/** Onde cada estilo aparece no editor (e no e-mail). */
export const STYLE_SELECTOR: Record<StyleKey, string> = {
  corpo: 'p',
  titulo1: 'h1',
  titulo2: 'h2',
  titulo3: 'h3',
  subtitulo1: 'h4',
  subtitulo2: 'h5',
  subtitulo3: 'h6',
  destaque: 'p[data-estilo="destaque"]',
};

export type Align = 'left' | 'center' | 'right' | 'justify';

export interface TextStyleDef {
  /** Pilha CSS da fonte (ver lib/fonts). */
  font: string;
  /** Tamanho em pontos. */
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** TUDO EM MAIÚSCULAS. */
  caps: boolean;
  color: string;
  align: Align;
  /** Espaçamento entre linhas (1 = simples). */
  lineHeight: number;
  /** Espaço antes e depois do parágrafo, em pontos. */
  spaceBefore: number;
  spaceAfter: number;
  /** Recuo da primeira linha e recuo à esquerda, em centímetros. */
  indentFirst: number;
  indentLeft: number;
  /** Cor de fundo (usada no Texto destacado). '' = sem fundo. */
  background: string;
}

export interface StyleProfile {
  id: string;
  name: string;
  active: boolean;
  styles: Record<StyleKey, TextStyleDef>;
  createdAt: number;
  updatedAt: number;
}

const stackOf = (n: string) => GMAIL_FONTS.find((f) => f.name === n)!.stack;
const [ARIAL, TIMES, GEORGIA] = ['Arial', 'Times New Roman', 'Georgia'].map(stackOf) as [
  string,
  string,
  string,
];

const base = (font: string): TextStyleDef => ({
  font,
  size: 12,
  bold: false,
  italic: false,
  underline: false,
  caps: false,
  color: '#000000',
  align: 'justify',
  lineHeight: 1.15,
  spaceBefore: 0,
  spaceAfter: 8,
  indentFirst: 0,
  indentLeft: 0,
  background: '',
});

function preset(
  font: string,
  body: Partial<TextStyleDef>,
  accent: string,
  titleCaps = false,
): Record<StyleKey, TextStyleDef> {
  const corpo = { ...base(font), ...body };
  const title = (size: number, extra: Partial<TextStyleDef> = {}): TextStyleDef => ({
    ...base(font),
    size,
    bold: true,
    color: accent,
    lineHeight: 1.15,
    spaceBefore: 12,
    spaceAfter: 6,
    caps: titleCaps,
    ...extra,
  });
  return {
    corpo,
    titulo1: title(corpo.size + 9),
    titulo2: title(corpo.size + 5),
    titulo3: title(corpo.size + 2),
    subtitulo1: title(corpo.size + 1, { caps: false, spaceBefore: 10, spaceAfter: 4 }),
    subtitulo2: title(corpo.size, { caps: false, italic: true, spaceBefore: 8, spaceAfter: 4 }),
    subtitulo3: title(corpo.size, {
      caps: false,
      bold: false,
      underline: true,
      spaceBefore: 6,
      spaceAfter: 4,
    }),
    destaque: {
      ...corpo,
      bold: true,
      color: '#7F3F00',
      background: '#FFF2CC',
      indentFirst: 0,
      indentLeft: 0.5,
      spaceBefore: 6,
      spaceAfter: 10,
    },
  };
}

/** Perfis prontos: o usuário parte de um deles e ajusta. */
export const PRESETS: { name: string; styles: Record<StyleKey, TextStyleDef> }[] = [
  { name: 'Padrão (Arial)', styles: preset(ARIAL, {}, '#1F3864') },
  {
    name: 'Jurídico (Times New Roman)',
    styles: preset(
      TIMES,
      { size: 12, align: 'justify', lineHeight: 1.5, indentFirst: 1.25, spaceAfter: 6 },
      '#000000',
      true,
    ),
  },
  {
    name: 'Clássico (Georgia)',
    styles: preset(GEORGIA, { size: 12, align: 'justify', lineHeight: 1.3 }, '#5B2C06'),
  },
];

export const DEFAULT_STYLES = PRESETS[0]!.styles;

/** Declarações CSS de um estilo. `block` inclui espaçamento, recuo e alinhamento. */
export function styleCss(d: TextStyleDef, block = true): string {
  const css = [
    `font-family:${toGmailFont(d.font)}`,
    `font-size:${d.size}pt`,
    `font-weight:${d.bold ? 'bold' : 'normal'}`,
    `font-style:${d.italic ? 'italic' : 'normal'}`,
    `color:${d.color}`,
    `line-height:${d.lineHeight}`,
  ];
  if (d.underline) css.push('text-decoration:underline');
  if (d.caps) css.push('text-transform:uppercase');
  if (block) {
    css.push(
      `text-align:${d.align}`,
      `margin:${d.spaceBefore}pt 0 ${d.spaceAfter}pt ${d.indentLeft}cm`,
      `text-indent:${d.indentFirst}cm`,
    );
    if (d.background) css.push(`background-color:${d.background}`, 'padding:4pt 6pt');
  }
  return css.join(';');
}

/**
 * Texto uniforme: títulos, subtítulos e destaque usam a fonte do Corpo e nunca ficam menores
 * que ele (no Gmail, fontes e tamanhos misturados parecem erro). Negrito, maiúsculas, cor,
 * alinhamento, espaçamento e fundo de cada estilo continuam valendo.
 */
export function uniformStyles(
  styles: Record<StyleKey, TextStyleDef>,
): Record<StyleKey, TextStyleDef> {
  const body = styles.corpo;
  const out = { ...styles };
  for (const k of STYLE_KEYS)
    if (k !== 'corpo')
      out[k] = { ...styles[k], font: body.font, size: Math.max(styles[k].size, body.size) };
  return out;
}

/** Folha de estilos do editor para o perfil (dentro de `.marandu-perfil`). */
export function profileCss(raw: Record<StyleKey, TextStyleDef>): string {
  const styles = uniformStyles(raw);
  const scope = '.marandu-perfil .marandu-editor';
  const rules = [`${scope}{${styleCss(styles.corpo, false)}}`];
  for (const k of STYLE_KEYS) rules.push(`${scope} ${STYLE_SELECTOR[k]}{${styleCss(styles[k])}}`);
  // Dentro de listas e tabelas, o parágrafo não leva espaçamento nem recuo de primeira linha.
  rules.push(`${scope} li p,${scope} td p,${scope} th p{margin:0;text-indent:0}`);
  // Linha em branco (Enter sem texto): só uma linha, sem o espaçamento do parágrafo.
  rules.push(
    `${scope} p:has(> br.ProseMirror-trailingBreak:only-child){margin-top:0;margin-bottom:0}`,
  );
  return rules.join('\n');
}

export function useActiveStyles(): Record<StyleKey, TextStyleDef> {
  return (
    useLiveQuery(
      async () => (await db.styleProfiles.filter((p) => p.active).first())?.styles,
      [],
    ) ?? DEFAULT_STYLES
  );
}

export async function activeStyles(): Promise<Record<StyleKey, TextStyleDef>> {
  return (await db.styleProfiles.filter((p) => p.active).first())?.styles ?? DEFAULT_STYLES;
}

/** Garante que exista ao menos um perfil (o Padrão) e devolve todos. */
export async function ensureProfiles(): Promise<StyleProfile[]> {
  if ((await db.styleProfiles.count()) === 0) {
    const now = Date.now();
    await db.styleProfiles.add({
      id: crypto.randomUUID(),
      name: 'Meu estilo',
      active: true,
      styles: structuredClone(DEFAULT_STYLES),
      createdAt: now,
      updatedAt: now,
    });
  }
  return db.styleProfiles.toArray();
}

export async function createProfile(
  name: string,
  styles: Record<StyleKey, TextStyleDef>,
): Promise<StyleProfile> {
  const clean =
    name
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60) || 'Novo perfil';
  const now = Date.now();
  const p: StyleProfile = {
    id: crypto.randomUUID(),
    name: clean,
    active: false,
    styles: structuredClone(styles),
    createdAt: now,
    updatedAt: now,
  };
  await db.styleProfiles.add(p);
  await activateProfile(p.id);
  return { ...p, active: true };
}

export async function activateProfile(id: string): Promise<void> {
  await db.transaction('rw', db.styleProfiles, async () => {
    await db.styleProfiles.toCollection().modify((p) => {
      p.active = p.id === id;
    });
  });
}

export async function updateStyle(
  id: string,
  key: StyleKey,
  patch: Partial<TextStyleDef>,
): Promise<void> {
  await db.styleProfiles
    .where('id')
    .equals(id)
    .modify((p) => {
      p.styles[key] = { ...p.styles[key], ...patch };
      p.updatedAt = Date.now();
    });
}

export async function renameProfile(id: string, name: string): Promise<void> {
  const clean = name
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 60);
  if (clean) await db.styleProfiles.update(id, { name: clean, updatedAt: Date.now() });
}

export async function replaceStyles(
  id: string,
  styles: Record<StyleKey, TextStyleDef>,
): Promise<void> {
  await db.styleProfiles.update(id, { styles: structuredClone(styles), updatedAt: Date.now() });
}

export async function deleteProfile(id: string): Promise<void> {
  await db.transaction('rw', db.styleProfiles, async () => {
    const p = await db.styleProfiles.get(id);
    await db.styleProfiles.delete(id);
    if (p?.active) {
      const first = await db.styleProfiles.toCollection().first();
      if (first) await db.styleProfiles.update(first.id, { active: true });
    }
  });
}
