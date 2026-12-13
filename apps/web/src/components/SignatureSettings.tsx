import { Button, Input, Label } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { ImagePlus, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { db, type SignatureRecord } from '../lib/db';
import {
  deleteSignature,
  saveSignature,
  setAccountSignature,
  setDefaultSignature,
  signatureHtml,
} from '../lib/signatures';
import { RichEditor } from './RichEditor';

const KINDS: [SignatureRecord['kind'], string, string][] = [
  ['editor', 'Editor', 'Texto formatado e imagens, como no Word.'],
  ['html', 'HTML', 'Cole o código HTML (por exemplo, de um gerador de assinaturas).'],
  ['texto', 'Texto simples', 'Só texto, sem formatação.'],
];

/** Mostra a assinatura como ela vai sair no e-mail. */
export function SignaturePreview({ sig }: { sig: Pick<SignatureRecord, 'kind' | 'content'> }) {
  return (
    <div
      className="marandu-editor max-h-64 overflow-auto rounded-md border border-dashed border-border bg-background p-3 text-sm"
      // HTML já limpo (sem scripts, formulários nem eventos) por signatureHtml.
      dangerouslySetInnerHTML={{ __html: signatureHtml(sig) }}
    />
  );
}

function SignatureEditor({
  initial,
  onDone,
}: {
  initial: SignatureRecord | null;
  onDone: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<SignatureRecord['kind']>(initial?.kind ?? 'editor');
  const [content, setContent] = useState(initial?.content ?? '');
  const [seed, setSeed] = useState(initial?.kind === 'editor' ? initial.content : '');
  const [error, setError] = useState<string | null>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const switchKind = (k: SignatureRecord['kind']) => {
    if (k === kind) return;
    // Converte o conteúdo para o novo modo, sem perder o que já foi escrito.
    if (k === 'texto') {
      const div = document.createElement('div');
      div.innerHTML = kind === 'texto' ? '' : signatureHtml({ kind, content });
      div.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
      div.querySelectorAll('p,div,li,tr').forEach((b) => b.append('\n'));
      setContent(
        kind === 'texto' ? content : (div.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim(),
      );
    } else {
      const html = content ? signatureHtml({ kind, content }) : '';
      setContent(html);
      if (k === 'editor') setSeed(html);
    }
    setKind(k);
  };

  return (
    <form
      aria-label={initial ? 'Editar assinatura' : 'Nova assinatura'}
      className="space-y-3 rounded-lg border border-border bg-muted/30 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        saveSignature({ ...(initial ? { id: initial.id } : {}), name, kind, content })
          .then(onDone)
          .catch((err: Error) => setError(err.message));
      }}
    >
      <div>
        <Label htmlFor="sig-name">Nome da assinatura</Label>
        <Input
          id="sig-name"
          placeholder="Ex.: Escritório, Pessoal, Resposta curta"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div role="radiogroup" aria-label="Tipo de assinatura" className="flex flex-wrap gap-2">
        {KINDS.map(([k, label, hint]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            title={hint}
            onClick={() => switchKind(k)}
            className={`rounded-md border px-3 py-1.5 text-sm ${kind === k ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border bg-background'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{KINDS.find(([k]) => k === kind)?.[2]}</p>

      {kind === 'editor' && (
        <RichEditor
          compact
          label="Assinatura"
          placeholder="Nome, cargo, telefone… Para pôr logotipo ou foto: aba Inserir → Imagens."
          initialHtml={seed}
          onChange={setContent}
        />
      )}
      {kind === 'html' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="sig-html">Código HTML</Label>
            <textarea
              id="sig-html"
              spellCheck={false}
              rows={10}
              className="w-full rounded-md border border-input bg-background p-2 font-mono text-xs"
              placeholder={'<p><strong>Seu nome</strong><br>Cargo · Empresa</p>'}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => imgRef.current?.click()}
            >
              <ImagePlus className="size-4" aria-hidden /> Inserir imagem no HTML
            </Button>
            <input
              ref={imgRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (f.size > 1024 * 1024)
                  return setError('Imagem grande demais para assinatura (máximo 1 MB).');
                const r = new FileReader();
                r.onload = () =>
                  setContent(
                    (c) =>
                      `${c}\n<img src="${String(r.result)}" alt="${f.name.replace(/"/g, '')}" style="max-width:300px;height:auto">`,
                  );
                r.readAsDataURL(f);
              }}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Como vai ficar</p>
            <SignaturePreview sig={{ kind, content }} />
            <p className="text-xs text-muted-foreground">
              Por segurança, scripts, formulários e códigos ativos são removidos.
            </p>
          </div>
        </div>
      )}
      {kind === 'texto' && (
        <div>
          <Label htmlFor="sig-text">Texto da assinatura</Label>
          <textarea
            id="sig-text"
            rows={6}
            className="w-full rounded-md border border-input bg-background p-2 text-sm"
            placeholder={'Seu nome\nCargo · Empresa\n(00) 00000-0000'}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit">Salvar assinatura</Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function SignatureSettings() {
  const signatures = useLiveQuery(() => db.signatures.toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const [editing, setEditing] = useState<SignatureRecord | 'new' | null>(null);
  const sorted = [...signatures].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, 'pt-BR'),
  );

  return (
    <div className="space-y-4">
      {editing ? (
        <SignatureEditor
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden /> Nova assinatura
        </Button>
      )}

      {sorted.length === 0 && !editing && (
        <p className="text-sm text-muted-foreground">
          Nenhuma assinatura ainda. Crie uma: ela entra automaticamente no fim dos seus e-mails.
        </p>
      )}

      <ul className="space-y-3" aria-label="Assinaturas salvas">
        {sorted.map((s) => (
          <li key={s.id} className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 font-medium">
                {s.name}
                {s.isDefault && (
                  <span className="ml-2 rounded bg-primary/15 px-1.5 py-0.5 text-xs text-primary">
                    Padrão
                  </span>
                )}
                <span className="ml-2 text-xs text-muted-foreground">
                  {KINDS.find(([k]) => k === s.kind)?.[1]}
                </span>
              </p>
              {!s.isDefault && (
                <Button size="sm" variant="outline" onClick={() => void setDefaultSignature(s.id)}>
                  <Star className="size-4" aria-hidden /> Tornar padrão
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                aria-label={`Editar assinatura ${s.name}`}
                onClick={() => setEditing(s)}
              >
                <Pencil className="size-4" aria-hidden /> Editar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Excluir assinatura ${s.name}`}
                onClick={() => {
                  if (window.confirm(`Excluir a assinatura “${s.name}”?`))
                    void deleteSignature(s.id);
                }}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
            <SignaturePreview sig={s} />
          </li>
        ))}
      </ul>

      {accounts.length > 0 && signatures.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Assinatura de cada conta</p>
          {accounts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
              <label htmlFor={`sig-acc-${a.id}`} className="min-w-48 truncate">
                {a.email}
              </label>
              <select
                id={`sig-acc-${a.id}`}
                className="h-9 rounded-md border border-input bg-background px-2"
                value={a.signatureId === undefined ? '__padrao' : a.signatureId}
                onChange={(e) =>
                  void setAccountSignature(
                    a.id,
                    e.target.value === '__padrao' ? null : e.target.value,
                  )
                }
              >
                <option value="__padrao">Usar a padrão</option>
                <option value="">Sem assinatura</option>
                {signatures.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
