import { Button, cn, Input, Label } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Download,
  Mail,
  Pencil,
  Search,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  deleteContact,
  deleteContacts,
  importContactsFile,
  renameContact,
  saveContact,
  toVCard,
  type ContactInput,
} from '../lib/contacts';
import { db, type ContactRecord } from '../lib/db';

const coll = new Intl.Collator('pt-BR', { sensitivity: 'base' });

function initials(c: ContactRecord): string {
  const src = c.name || c.email;
  const parts = src.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

const EMPTY: ContactInput = { email: '', name: '', phone: '', company: '', notes: '' };

function ContactForm({ initial, onDone }: { initial: ContactRecord | null; onDone: () => void }) {
  const [v, setV] = useState<ContactInput>(
    initial
      ? {
          email: initial.email,
          name: initial.name,
          phone: initial.phone ?? '',
          company: initial.company ?? '',
          notes: initial.notes ?? '',
        }
      : EMPTY,
  );
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<ContactInput>) => setV((o) => ({ ...o, ...p }));
  return (
    <form
      aria-label={initial ? 'Editar contato' : 'Novo contato'}
      className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        (initial ? renameContact(initial.id, v) : saveContact(v))
          .then(onDone)
          .catch((err: Error) => setError(err.message));
      }}
    >
      <h2 className="text-base font-semibold sm:col-span-2">
        {initial ? 'Editar contato' : 'Novo contato'}
      </h2>
      <div>
        <Label htmlFor="ct-name">Nome</Label>
        <Input
          id="ct-name"
          autoFocus
          value={v.name}
          maxLength={120}
          onChange={(e) => set({ name: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="ct-email">E-mail</Label>
        <Input
          id="ct-email"
          type="email"
          required
          value={v.email}
          onChange={(e) => set({ email: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="ct-phone">Telefone</Label>
        <Input
          id="ct-phone"
          type="tel"
          value={v.phone}
          maxLength={40}
          onChange={(e) => set({ phone: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="ct-company">Empresa</Label>
        <Input
          id="ct-company"
          value={v.company}
          maxLength={120}
          onChange={(e) => set({ company: e.target.value })}
        />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="ct-notes">Observações</Label>
        <textarea
          id="ct-notes"
          rows={2}
          maxLength={2000}
          className="w-full rounded-md border border-input bg-background p-2 text-sm"
          value={v.notes}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">Salvar contato</Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function ContactsPage() {
  const contacts = useLiveQuery(() => db.contacts.toArray(), [], []);
  const total = contacts.length;
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<ContactRecord | 'new' | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [onlyFav, setOnlyFav] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return contacts
      .filter((c) => !onlyFav || c.favorite)
      .filter(
        (c) =>
          !q ||
          [c.name, c.email, c.company, c.phone].some((f) =>
            f?.toLocaleLowerCase('pt-BR').includes(q),
          ),
      )
      .sort((a, b) => coll.compare(a.name || a.email, b.name || b.email));
  }, [contacts, query, onlyFav]);

  // Só valem os selecionados que ainda existem.
  const existing = new Set(contacts.map((c) => c.id));
  const chosen = [...selected].filter((id) => existing.has(id));
  const visibleIds = list.map((c) => c.id);
  const allVisible = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someVisible = visibleIds.some((id) => selected.has(id));
  const toggleOne = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSelected((s) => {
      const n = new Set(s);
      if (allVisible) visibleIds.forEach((id) => n.delete(id));
      else visibleIds.forEach((id) => n.add(id));
      return n;
    });

  const say = (t: string) => {
    setStatus(t);
    window.setTimeout(() => setStatus(null), 5000);
  };

  const exportAll = () => {
    const blob = new Blob([toVCard(list)], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contatos-marandu.vcf';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Users className="size-5" aria-hidden /> Contatos
          </h1>
          <p className="text-sm text-muted-foreground">
            {contacts.length} contato(s) salvo(s) neste computador. Eles aparecem como sugestão ao
            escrever um e-mail.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setEditing('new')}>
            <UserPlus className="size-4" aria-hidden /> Novo contato
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" aria-hidden /> Importar (.vcf ou .csv)
          </Button>
          <Button variant="outline" onClick={exportAll} disabled={!list.length}>
            <Download className="size-4" aria-hidden /> Exportar (.vcf)
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".vcf,.csv,text/vcard,text/x-vcard,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (f.size > 20 * 1024 * 1024) return say('Arquivo grande demais (máximo 20 MB).');
              void f
                .arrayBuffer()
                .then((b) => importContactsFile(new Uint8Array(b)))
                .then(({ added, updated }) =>
                  say(
                    added || updated
                      ? `Importação concluída: ${added} novo(s), ${updated} atualizado(s).`
                      : 'Nenhum contato com e-mail foi encontrado no arquivo.',
                  ),
                );
            }}
          />
        </div>
      </header>

      {status && (
        <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm text-primary">
          {status}
        </p>
      )}

      {editing && (
        <ContactForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-60 flex-1">
          <Search
            className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Buscar contatos"
            placeholder="Buscar por nome, e-mail, empresa ou telefone"
            className="pl-8"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button
          variant={onlyFav ? 'default' : 'outline'}
          aria-pressed={onlyFav}
          onClick={() => setOnlyFav((f) => !f)}
        >
          <Star className="size-4" aria-hidden /> Favoritos
        </Button>
      </div>

      {list.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={allVisible}
              ref={(el) => {
                if (el) el.indeterminate = someVisible && !allVisible;
              }}
              onChange={toggleAll}
            />
            {query || onlyFav
              ? `Selecionar os ${list.length} da busca`
              : `Selecionar todos (${list.length})`}
          </label>
          {chosen.length > 0 && (
            <>
              <span className="text-muted-foreground">{chosen.length} selecionado(s)</span>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                Limpar seleção
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto text-destructive hover:text-destructive"
                onClick={() => setConfirming(true)}
              >
                <Trash2 className="size-4" aria-hidden /> Apagar selecionados ({chosen.length})
              </Button>
            </>
          )}
        </div>
      )}

      {confirming && chosen.length > 0 && (
        <div
          role="alertdialog"
          aria-labelledby="apagar-titulo"
          aria-describedby="apagar-texto"
          className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <p id="apagar-titulo" className="font-semibold">
            {chosen.length === total
              ? `Apagar todos os ${total} contatos?`
              : `Apagar ${chosen.length} contato(s)?`}
          </p>
          <p id="apagar-texto" className="text-sm text-muted-foreground">
            Isso não pode ser desfeito. Os e-mails não são apagados, só os contatos. Se quiser
            guardar uma cópia, cancele e use “Exportar (.vcf)” antes.
          </p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              onClick={async () => {
                const n = await deleteContacts(chosen);
                setSelected(new Set());
                setConfirming(false);
                say(`${n} contato(s) apagado(s).`);
              }}
            >
              <Trash2 className="size-4" aria-hidden /> Apagar
            </Button>
            <Button variant="ghost" autoFocus onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {contacts.length
            ? 'Nenhum contato encontrado com essa busca.'
            : 'Nenhum contato ainda. Clique em “Novo contato”, importe um arquivo .vcf ou .csv (Google Contatos, Outlook, celular, planilha) ou envie um e-mail: quem recebe vira contato.'}
        </div>
      ) : (
        <ul
          className="divide-y divide-border rounded-xl border border-border bg-card"
          aria-label="Lista de contatos"
        >
          {list.map((c) => (
            <li
              key={c.id}
              className={cn(
                'flex flex-wrap items-center gap-3 p-3',
                selected.has(c.id) && 'bg-primary/5',
              )}
            >
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-primary"
                aria-label={`Selecionar ${c.name || c.email}`}
                checked={selected.has(c.id)}
                onChange={() => toggleOne(c.id)}
              />
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary"
                aria-hidden
              >
                {initials(c)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.name || c.email}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {c.email}
                  {c.phone ? ` · ${c.phone}` : ''}
                  {c.company ? ` · ${c.company}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={
                    c.favorite
                      ? `Tirar ${c.email} dos favoritos`
                      : `Marcar ${c.email} como favorito`
                  }
                  aria-pressed={!!c.favorite}
                  onClick={() => void saveContact({ email: c.email, favorite: !c.favorite })}
                >
                  <Star
                    className={c.favorite ? 'size-4 fill-amber-400 text-amber-500' : 'size-4'}
                    aria-hidden
                  />
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link
                    to={`/escrever?para=${encodeURIComponent(c.name ? `${c.name} <${c.email}>` : c.email)}`}
                  >
                    <Mail className="size-4" aria-hidden /> Escrever
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Editar ${c.email}`}
                  onClick={() => setEditing(c)}
                >
                  <Pencil className="size-4" aria-hidden />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Excluir ${c.email}`}
                  onClick={() => {
                    if (window.confirm(`Excluir o contato ${c.name || c.email}?`))
                      void deleteContact(c.email);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
