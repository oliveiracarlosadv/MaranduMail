/**
 * Catálogo de fontes do editor: SOMENTE as que o Gmail oferece ao escrever, para o e-mail
 * chegar igual para quem recebe. Qualquer outra fonte (de versões antigas, colada de outro
 * lugar) é trocada pela mais parecida desta lista na hora de enviar.
 */
export interface FontChoice {
  name: string;
  /** Pilha CSS: a fonte e as parecidas, caso quem recebe não a tenha. */
  stack: string;
}

export const GMAIL_FONTS: FontChoice[] = [
  { name: 'Arial', stack: 'Arial, Helvetica, sans-serif' },
  { name: 'Times New Roman', stack: '"Times New Roman", Times, serif' },
  { name: 'Georgia', stack: 'Georgia, serif' },
  { name: 'Garamond', stack: 'Garamond, "Times New Roman", serif' },
  { name: 'Verdana', stack: 'Verdana, sans-serif' },
  { name: 'Tahoma', stack: 'Tahoma, sans-serif' },
  { name: 'Trebuchet MS', stack: '"Trebuchet MS", sans-serif' },
  { name: 'Arial Narrow', stack: '"Arial Narrow", Arial, sans-serif' },
  { name: 'Arial Black', stack: '"Arial Black", Arial, sans-serif' },
  { name: 'Comic Sans MS', stack: '"Comic Sans MS", sans-serif' },
  { name: 'Courier New', stack: '"Courier New", Courier, monospace' },
];

export const ALL_FONTS = GMAIL_FONTS;
export const DEFAULT_FONT = GMAIL_FONTS[0]!;
export const FONT_GROUPS: [string, FontChoice[]][] = [['Fontes do Gmail', GMAIL_FONTS]];

const byName = (n: string) => GMAIL_FONTS.find((f) => f.name === n)!.stack;

/** Fontes que não existem no Gmail → a mais parecida que existe. */
const SUBSTITUTES: [RegExp, string][] = [
  [
    /palatino|book antiqua|pagella|p052|baskerville|lora|merriweather|playfair|pt serif|source serif|crimson|cambria/i,
    'Georgia',
  ],
  [/garamond/i, 'Garamond'],
  [/times|tinos/i, 'Times New Roman'],
  [/calibri|carlito|inter\b|lato|montserrat|open sans|roboto|helvetica|arimo|segoe/i, 'Arial'],
  [/courier|consolas|menlo|monaco|mono/i, 'Courier New'],
];

/** Devolve a pilha do Gmail equivalente a qualquer `font-family` (ou nome de fonte). */
export function toGmailFont(family: string | null | undefined): string {
  const f = (family ?? '').trim();
  if (!f) return DEFAULT_FONT.stack;
  const exact = GMAIL_FONTS.find((g) => g.stack === f || g.name.toLowerCase() === f.toLowerCase());
  if (exact) return exact.stack;
  const first = f.split(',')[0]!.replace(/["']/g, '').trim().toLowerCase();
  const named = GMAIL_FONTS.find((g) => g.name.toLowerCase() === first);
  if (named) return named.stack;
  for (const [re, name] of SUBSTITUTES) if (re.test(first)) return byName(name);
  if (/monospace/i.test(f)) return byName('Courier New');
  if (/sans-serif/i.test(f)) return byName('Arial');
  if (/serif/i.test(f)) return byName('Times New Roman');
  return DEFAULT_FONT.stack;
}

export function fontName(stack: string | null | undefined): string {
  const s = toGmailFont(stack);
  return GMAIL_FONTS.find((f) => f.stack === s)?.name ?? DEFAULT_FONT.name;
}
