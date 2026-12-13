import { Button, cn, Input, Label } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { EyeOff, Mail, Pencil, Plus, Search, Trash2, UsersRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  deleteGroup,
  groupRecipients,
  MAX_GROUP_MEMBERS,
  parseEmailList,
  saveGroup,
} from '../lib/contact-groups';
import { db, type ContactGroupRecord, type ContactRecord } from '../lib/db';

const coll = new Intl.Collator('pt-BR', { sensitivity: 'base' });

function GroupForm({
  initial,
  contacts,
  onDone,
}: {
  initial: ContactGroupRecord | null;
  contacts: ContactRecord[];
  onDone: (msg?: string) => void;
}) {
  const known = useMemo(() => new Set(contacts.map((c) => c.email)), [contacts]);
  const [name, setName] = useState(initial?.name ?? '');
  const [picked, setPicked] = useState<Set<string>>(
    new Set((initial?.emails ?? []).filter((e) => known.has(e))),
  );
  const [extra, setExtra] = useState(
    (initial?.emails ?? []).filter((e) => !known.has(e)).join(', '),
  );
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return contacts
      .filter(
        (c) =>
          !q || [c.name, c.email, c.company].some((f) => f?.toLocaleLowerCase('pt-BR').includes(q)),
      )
      .sort((a, b) => coll.compare(a.name || a.email, b.name || b.email));
  }, [contacts, query]);

  const extraEmails = parseEmailList(extra);
  const total = new Set([...picked, ...extraEmails]).size;
  const allVisible = list.length > 0 && list.every((c) => picked.has(c.email));

  const toggle = (email: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(email)) n.delete(email);
      else n.add(email);
      return n;
    });

  return (
    <form
      aria-label={initial ? 'Editar grupo' : 'Novo grupo'}
      className="space-y-4 rounded-xl border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        saveGroup({ name, emails: [...picked, ...extraEmails] }, initial?.id)
          .then((g) => onDone(`Grupo “${g.name}” salvo com ${g.emails.length} e-mail(s).`))
          .catch((err: Error) => setError(err.message));
      }}
    >
      <h2 className="text-base font-semibold">{initial ? 'Editar grupo' : 'Novo grupo'}</h2>
      <div className="max-w-md">
        <Label htmlFor="gr-name">Nome do grupo</Label>
        <Input
          id="gr-name"
          autoFocus
          required
          maxLength={80}
          placeholder="Ex.: Clientes, Equipe, Parceiros"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Escolha os contatos</legend>
        {contacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Você ainda não tem contatos salvos. Cadastre em{' '}
            <Link to="/contatos" className="text-primary underline">
              Contatos
            </Link>{' '}
            ou digite os e-mails no campo abaixo.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-56 flex-1">
                <Search
                  className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  aria-label="Buscar contatos para o grupo"
                  placeholder="Buscar por nome, e-mail ou empresa"
                  className="pl-8"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={allVisible}
                  onChange={() =>
                    setPicked((s) => {
                      const n = new Set(s);
                      list.forEach((c) => (allVisible ? n.delete(c.email) : n.add(c.email)));
                      return n;
                    })
                  }
                />
                {query ? `Marcar os ${list.length} da busca` : `Marcar todos (${list.length})`}
              </label>
            </div>
            <ul
              aria-label="Contatos para o grupo"
              className="max-h-72 divide-y divide-border overflow-auto rounded-lg border border-border"
            >
              {list.map((c) => (
                <li key={c.id}>
                  <label
                    className={cn(
                      'flex cursor-pointer items-center gap-3 px-3 py-2 text-sm',
                      picked.has(c.email) && 'bg-primary/5',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-primary"
                      checked={picked.has(c.email)}
                      onChange={() => toggle(c.email)}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{c.name || c.email}</span>
                      {c.name && <span className="ml-2 text-muted-foreground">{c.email}</span>}
                    </span>
                  </label>
                </li>
              ))}
              {list.length === 0 && (
                <li className="p-3 text-sm text-muted-foreground">
                  Nenhum contato com essa busca.
                </li>
              )}
            </ul>
          </>
        )}
      </fieldset>

      <div>
        <Label htmlFor="gr-extra">Outros e-mails (opcional)</Label>
        <textarea
          id="gr-extra"
          rows={2}
          className="w-full rounded-md border border-input bg-background p-2 text-sm"
          placeholder="Cole ou digite e-mails separados por vírgula, ponto e vírgula ou linha"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
        />
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {total} e-mail(s) no grupo (máximo {MAX_GROUP_MEMBERS}).
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit">Salvar grupo</Button>
        <Button type="button" variant="outline" onClick={() => onDone()}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function GroupsPage() {
  const groups = useLiveQuery(() => db.contactGroups.toArray(), [], []);
  const contacts = useLiveQuery(() => db.contacts.toArray(), [], []);
  const [editing, setEditing] = useState<ContactGroupRecord | 'new' | null>(null);
  const [confirming, setConfirming] = useState<ContactGroupRecord | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const byEmail = useMemo(() => new Map(contacts.map((c) => [c.email, c])), [contacts]);
  const sorted = [...groups].sort((a, b) => coll.compare(a.name, b.name));

  const say = (t: string) => {
    setStatus(t);
    window.setTimeout(() => setStatus(null), 5000);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <UsersRound className="size-5" aria-hidden /> Grupos de contatos
          </h1>
          <p className="text-sm text-muted-foreground">
            Junte vários e-mails num grupo e escreva para todos de uma vez. Ao escrever, digite o
            nome do grupo no campo Para.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden /> Novo grupo
        </Button>
      </header>

      {status && (
        <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm text-primary">
          {status}
        </p>
      )}

      {editing && (
        <GroupForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? null : editing}
          contacts={contacts}
          onDone={(msg) => {
            setEditing(null);
            if (msg) say(msg);
          }}
        />
      )}

      {confirming && (
        <div
          role="alertdialog"
          aria-labelledby="apagar-grupo-titulo"
          aria-describedby="apagar-grupo-texto"
          className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <p id="apagar-grupo-titulo" className="font-semibold">
            Excluir o grupo “{confirming.name}”?
          </p>
          <p id="apagar-grupo-texto" className="text-sm text-muted-foreground">
            Só o grupo é apagado. Os contatos e os e-mails continuam.
          </p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              onClick={async () => {
                await deleteGroup(confirming.id);
                say(`Grupo “${confirming.name}” excluído.`);
                setConfirming(null);
              }}
            >
              <Trash2 className="size-4" aria-hidden /> Excluir grupo
            </Button>
            <Button variant="ghost" autoFocus onClick={() => setConfirming(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum grupo ainda. Clique em “Novo grupo”, dê um nome (por exemplo, Clientes) e marque os
          contatos.
        </div>
      ) : (
        <ul
          aria-label="Lista de grupos"
          className="divide-y divide-border rounded-xl border border-border bg-card"
        >
          {sorted.map((g) => {
            const to = encodeURIComponent(groupRecipients(g, contacts));
            const names = g.emails.map((e) => byEmail.get(e)?.name || e);
            return (
              <li key={g.id} className="flex flex-wrap items-center gap-3 p-3">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
                  aria-hidden
                >
                  <UsersRound className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {g.name}{' '}
                    <span className="font-normal text-muted-foreground">
                      · {g.emails.length} e-mail(s)
                    </span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {names.slice(0, 6).join(', ')}
                    {names.length > 6 ? ` e mais ${names.length - 6}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/escrever?para=${to}`}>
                      <Mail className="size-4" aria-hidden /> Escrever
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      to={`/escrever?cco=${to}`}
                      title="Cada pessoa recebe sem ver os e-mails das outras"
                    >
                      <EyeOff className="size-4" aria-hidden /> Em cópia oculta
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Editar o grupo ${g.name}`}
                    onClick={() => setEditing(g)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Excluir o grupo ${g.name}`}
                    onClick={() => setConfirming(g)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
