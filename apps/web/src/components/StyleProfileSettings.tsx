import { Button, Input, Label } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../lib/db';
import { FONT_GROUPS, toGmailFont } from '../lib/fonts';
import {
  activateProfile,
  createProfile,
  deleteProfile,
  ensureProfiles,
  PRESETS,
  renameProfile,
  replaceStyles,
  STYLE_KEYS,
  STYLE_LABEL,
  styleCss,
  updateStyle,
  type Align,
  type StyleKey,
  type StyleProfile,
  type TextStyleDef,
} from '../lib/style-profiles';

const ALIGNS: [Align, string][] = [
  ['left', 'Esquerda'],
  ['center', 'Centro'],
  ['right', 'Direita'],
  ['justify', 'Justificado'],
];
const LINES = [1, 1.15, 1.3, 1.5, 2, 2.5, 3];
const field = 'h-9 rounded-md border border-input bg-background px-2 text-sm';

const SAMPLE: Record<StyleKey, string> = {
  corpo:
    'Este é o corpo do texto do seu e-mail. Ele mostra a fonte, o tamanho, o alinhamento, o recuo e o espaçamento escolhidos para os parágrafos.',
  titulo1: 'Título 1 do documento',
  titulo2: 'Título 2 da seção',
  titulo3: 'Título 3 da subseção',
  subtitulo1: 'Subtítulo 1',
  subtitulo2: 'Subtítulo 2',
  subtitulo3: 'Subtítulo 3',
  destaque: 'Texto destacado: informação importante que deve chamar a atenção.',
};

function num(v: string, min: number, max: number, fallback: number) {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function StyleEditor({ profile, k }: { profile: StyleProfile; k: StyleKey }) {
  const d = profile.styles[k];
  const set = (patch: Partial<TextStyleDef>) => void updateStyle(profile.id, k, patch);
  const id = (f: string) => `est-${k}-${f}`;
  const toggle = (prop: 'bold' | 'italic' | 'underline' | 'caps', label: string, short: string) => (
    <button
      type="button"
      aria-pressed={d[prop]}
      title={label}
      aria-label={label}
      onClick={() => set({ [prop]: !d[prop] })}
      className={`size-9 rounded-md border text-sm ${d[prop] ? 'border-primary bg-primary/15 text-primary' : 'border-input bg-background'}`}
      style={
        prop === 'bold'
          ? { fontWeight: 700 }
          : prop === 'italic'
            ? { fontStyle: 'italic' }
            : prop === 'underline'
              ? { textDecoration: 'underline' }
              : undefined
      }
    >
      {short}
    </button>
  );
  return (
    <details className="group rounded-lg border border-border bg-card" open={k === 'corpo'}>
      <summary className="flex cursor-pointer items-center gap-3 px-3 py-2">
        <span className="w-36 shrink-0 text-sm font-semibold">{STYLE_LABEL[k]}</span>
        <span
          className="min-w-0 flex-1 truncate"
          style={{
            fontFamily: d.font,
            fontWeight: d.bold ? 700 : 400,
            fontStyle: d.italic ? 'italic' : 'normal',
            textDecoration: d.underline ? 'underline' : 'none',
            textTransform: d.caps ? 'uppercase' : 'none',
            color: d.color,
            background: d.background || undefined,
            fontSize: `${Math.min(d.size, 22)}pt`,
          }}
        >
          {STYLE_LABEL[k]}
        </span>
        <Pencil className="size-4 text-muted-foreground" aria-hidden />
      </summary>
      <div className="space-y-3 border-t border-border p-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={id('fonte')}>Fonte</Label>
            <select
              id={id('fonte')}
              className={`${field} w-52`}
              value={toGmailFont(d.font)}
              style={{ fontFamily: toGmailFont(d.font) }}
              onChange={(e) => set({ font: e.target.value })}
            >
              {FONT_GROUPS.map(([g, fonts]) => (
                <optgroup key={g} label={g}>
                  {fonts.map((f) => (
                    <option key={f.name} value={f.stack} style={{ fontFamily: f.stack }}>
                      {f.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={id('tam')}>Tamanho (8 a 40)</Label>
            <Input
              id={id('tam')}
              type="number"
              min={8}
              max={40}
              step={0.5}
              className="w-20"
              value={d.size}
              onChange={(e) => set({ size: num(e.target.value, 8, 40, d.size) })}
            />
          </div>
          <div role="group" aria-label="Estilo da fonte" className="flex gap-1">
            {toggle('bold', 'Negrito', 'N')}
            {toggle('italic', 'Itálico', 'I')}
            {toggle('underline', 'Sublinhado', 'S')}
            {toggle('caps', 'Maiúsculas', 'AA')}
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={id('cor')}>Cor</Label>
            <input
              id={id('cor')}
              type="color"
              className="block h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
              value={d.color}
              onChange={(e) => set({ color: e.target.value })}
            />
          </div>
          {k === 'destaque' && (
            <div className="flex flex-col gap-1">
              <Label htmlFor={id('fundo')}>Fundo</Label>
              <div className="flex items-center gap-1">
                <input
                  id={id('fundo')}
                  type="color"
                  className="block h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                  value={d.background || '#ffffff'}
                  onChange={(e) => set({ background: e.target.value })}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => set({ background: '' })}
                >
                  Sem fundo
                </Button>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={id('alin')}>Alinhamento</Label>
            <select
              id={id('alin')}
              className={`${field} w-36`}
              value={d.align}
              onChange={(e) => set({ align: e.target.value as Align })}
            >
              {ALIGNS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={id('linha')}>Entre linhas</Label>
            <select
              id={id('linha')}
              className={`${field} w-24`}
              value={String(d.lineHeight)}
              onChange={(e) => set({ lineHeight: Number(e.target.value) })}
            >
              {[...new Set([...LINES, d.lineHeight])]
                .sort((a, b) => a - b)
                .map((v) => (
                  <option key={v} value={String(v)}>
                    {String(v).replace('.', ',')}
                  </option>
                ))}
            </select>
          </div>
          {(
            [
              ['spaceBefore', 'Espaço antes (pt)', 0, 72, 1],
              ['spaceAfter', 'Espaço depois (pt)', 0, 72, 1],
              ['indentFirst', 'Recuo 1ª linha (cm)', 0, 5, 0.25],
              ['indentLeft', 'Recuo à esquerda (cm)', 0, 10, 0.25],
            ] as const
          ).map(([prop, label, min, max, step]) => (
            <div key={prop} className="flex flex-col gap-1">
              <Label htmlFor={id(prop)}>{label}</Label>
              <Input
                id={id(prop)}
                type="number"
                min={min}
                max={max}
                step={step}
                className="w-24"
                value={d[prop]}
                onChange={(e) => set({ [prop]: num(e.target.value, min, max, d[prop]) })}
              />
            </div>
          ))}
        </div>
        <div className="rounded-md border border-dashed border-border bg-white p-3 text-black">
          <p style={{ ...cssToStyle(styleCss(d)) }}>{SAMPLE[k]}</p>
        </div>
      </div>
    </details>
  );
}

/** Converte "a:b;c:d" em objeto de estilo do React (para a prévia). */
function cssToStyle(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of css.split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const prop = part
      .slice(0, i)
      .trim()
      .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    out[prop] = part.slice(i + 1).trim();
  }
  return out;
}

export function StyleProfileSettings() {
  useEffect(() => {
    void ensureProfiles();
  }, []);
  const profiles = useLiveQuery(() => db.styleProfiles.toArray(), [], []);
  const active = profiles.find((p) => p.active) ?? profiles[0];
  const [naming, setNaming] = useState<'novo' | 'renomear' | null>(null);
  const [name, setName] = useState('');
  const [base, setBase] = useState('atual');

  if (!active) return <p className="text-sm text-muted-foreground">Carregando…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="perfil-ativo">Perfil em uso</Label>
          <select
            id="perfil-ativo"
            className={`${field} w-64`}
            value={active.id}
            onChange={(e) => void activateProfile(e.target.value)}
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setNaming('novo');
            setName('');
            setBase('atual');
          }}
        >
          <Plus className="size-4" aria-hidden /> Novo perfil
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setNaming('renomear');
            setName(active.name);
          }}
        >
          <Pencil className="size-4" aria-hidden /> Renomear
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={profiles.length < 2}
          title={profiles.length < 2 ? 'É preciso ter ao menos um perfil.' : undefined}
          onClick={() => {
            if (window.confirm(`Excluir o perfil “${active.name}”?`)) void deleteProfile(active.id);
          }}
        >
          <Trash2 className="size-4" aria-hidden /> Excluir
        </Button>
      </div>

      {naming && (
        <form
          className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-muted/30 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            // Lê o nome direto do campo (o que está na tela é o que vale).
            const typed = String(new FormData(e.currentTarget).get('nome') ?? name);
            if (naming === 'renomear') void renameProfile(active.id, typed);
            else {
              const preset = PRESETS.find((p) => p.name === base);
              void createProfile(typed, preset ? preset.styles : active.styles);
            }
            setNaming(null);
          }}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="estilo-perfil-nome">Nome do perfil de estilos</Label>
            <Input
              id="estilo-perfil-nome"
              name="nome"
              autoFocus
              maxLength={60}
              placeholder="Ex.: Petições, Escritório, Pessoal"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {naming === 'novo' && (
            <div className="flex flex-col gap-1">
              <Label htmlFor="perfil-base">Começar de</Label>
              <select
                id="perfil-base"
                className={`${field} w-64`}
                value={base}
                onChange={(e) => setBase(e.target.value)}
              >
                <option value="atual">Uma cópia de “{active.name}”</option>
                {PRESETS.map((p) => (
                  <option key={p.name} value={p.name}>
                    Modelo: {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button type="submit">{naming === 'novo' ? 'Criar perfil' : 'Salvar nome'}</Button>
          <Button type="button" variant="ghost" onClick={() => setNaming(null)}>
            Cancelar
          </Button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Aplicar um modelo pronto a este perfil:</span>
        {PRESETS.map((p) => (
          <Button
            key={p.name}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              if (
                window.confirm(`Trocar todos os estilos de “${active.name}” pelo modelo ${p.name}?`)
              )
                void replaceStyles(active.id, p.styles);
            }}
          >
            {p.name.includes('Arial') ? (
              <RotateCcw className="size-3.5" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
            {p.name}
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        {STYLE_KEYS.map((k) => (
          <StyleEditor key={`${active.id}-${k}`} profile={active} k={k} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        As mudanças são salvas na hora e valem para o editor e para os e-mails enviados. Só há as
        fontes que o Gmail tem, para o e-mail chegar igual. Títulos, subtítulos e destaque usam a
        fonte do Corpo e nunca ficam menores que ele: o texto fica uniforme.
      </p>
    </div>
  );
}
