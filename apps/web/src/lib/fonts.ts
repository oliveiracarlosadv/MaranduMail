/** Catálogo de fontes do editor. */
export interface FontChoice {
  name: string;
  /** Pilha CSS: a fonte e as parecidas, caso quem recebe não a tenha. */
  stack: string;
}

/** Fontes padrão (as mais seguras para e-mail e documentos). */
export const STANDARD_FONTS: FontChoice[] = [
  { name: 'Arial', stack: 'Arial, Arimo, Helvetica, sans-serif' },
  { name: 'Times New Roman', stack: '"Times New Roman", Tinos, Times, serif' },
  {
    name: 'Palatino Linotype',
    stack: '"Palatino Linotype", Palatino, "Book Antiqua", "TeX Gyre Pagella", P052, serif',
  },
];

/** Fontes públicas e gratuitas (Google Fonts, licença aberta), incluídas no app. */
export const FREE_FONTS: FontChoice[] = [
  { name: 'Crimson Pro', stack: '"Crimson Pro", Georgia, serif' },
  { name: 'EB Garamond', stack: '"EB Garamond", Garamond, Georgia, serif' },
  { name: 'Inter', stack: 'Inter, Arial, sans-serif' },
  { name: 'Lato', stack: 'Lato, Arial, sans-serif' },
  { name: 'Libre Baskerville', stack: '"Libre Baskerville", Baskerville, Georgia, serif' },
  { name: 'Lora', stack: 'Lora, Georgia, serif' },
  { name: 'Merriweather', stack: 'Merriweather, Georgia, serif' },
  { name: 'Montserrat', stack: 'Montserrat, Arial, sans-serif' },
  { name: 'Open Sans', stack: '"Open Sans", Arial, sans-serif' },
  { name: 'Playfair Display', stack: '"Playfair Display", Georgia, serif' },
  { name: 'PT Serif', stack: '"PT Serif", Georgia, serif' },
  { name: 'Roboto', stack: 'Roboto, Arial, sans-serif' },
  { name: 'Source Serif 4', stack: '"Source Serif 4", Georgia, serif' },
];

/** Fontes comuns que já vêm no Windows ou no Mac. */
export const SYSTEM_FONTS: FontChoice[] = [
  { name: 'Calibri', stack: 'Calibri, Carlito, sans-serif' },
  { name: 'Cambria', stack: 'Cambria, Caladea, serif' },
  { name: 'Courier New', stack: '"Courier New", Courier, monospace' },
  { name: 'Garamond', stack: 'Garamond, "EB Garamond", serif' },
  { name: 'Georgia', stack: 'Georgia, serif' },
  { name: 'Tahoma', stack: 'Tahoma, Geneva, sans-serif' },
  { name: 'Trebuchet MS', stack: '"Trebuchet MS", sans-serif' },
  { name: 'Verdana', stack: 'Verdana, Geneva, sans-serif' },
];

export const ALL_FONTS = [...STANDARD_FONTS, ...FREE_FONTS, ...SYSTEM_FONTS];
export const DEFAULT_FONT = STANDARD_FONTS[0]!;

export const FONT_GROUPS: [string, FontChoice[]][] = [
  ['Padrão', STANDARD_FONTS],
  ['Gratuitas (incluídas no app)', FREE_FONTS],
  ['Do sistema', SYSTEM_FONTS],
];

export function fontName(stack: string | null | undefined): string {
  return ALL_FONTS.find((f) => f.stack === stack)?.name ?? DEFAULT_FONT.name;
}
