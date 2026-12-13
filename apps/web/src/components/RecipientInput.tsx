import { Input } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useMemo, useState } from 'react';
import { UsersRound } from 'lucide-react';
import { groupRecipients } from '../lib/contact-groups';
import { formatContact } from '../lib/contacts';
import { db, type ContactGroupRecord, type ContactRecord } from '../lib/db';

type Suggestion =
  | { kind: 'grupo'; id: string; group: ContactGroupRecord }
  | { kind: 'contato'; id: string; contact: ContactRecord };

/** Campo de destinatários com sugestões dos grupos e dos contatos salvos (para o último endereço digitado). */
export function RecipientInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const contacts = useLiveQuery(() => db.contacts.toArray(), [], []);
  const groups = useLiveQuery(() => db.contactGroups.toArray(), [], []);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const lastComma = Math.max(value.lastIndexOf(','), value.lastIndexOf(';'));
  const head = lastComma >= 0 ? value.slice(0, lastComma + 1) : '';
  const term = value
    .slice(lastComma + 1)
    .trim()
    .toLocaleLowerCase('pt-BR');

  const matches = useMemo<Suggestion[]>(() => {
    if (term.length < 1) return [];
    const already = value.toLowerCase();
    const gs: Suggestion[] = groups
      .filter((g) => g.name.toLocaleLowerCase('pt-BR').includes(term))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      .slice(0, 3)
      .map((g) => ({ kind: 'grupo', id: `g:${g.id}`, group: g }));
    const cs: Suggestion[] = contacts
      .filter(
        (c) =>
          (c.email.includes(term) || c.name.toLocaleLowerCase('pt-BR').includes(term)) &&
          !already.slice(0, head.length).includes(c.email),
      )
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt - a.updatedAt)
      .slice(0, 8 - gs.length)
      .map((c) => ({ kind: 'contato', id: c.id, contact: c }));
    return [...gs, ...cs];
  }, [contacts, groups, term, value, head.length]);

  const pick = (i: number) => {
    const m = matches[i];
    if (!m) return;
    let text: string;
    if (m.kind === 'grupo') {
      // Não repete quem já está no campo.
      const before = head.toLowerCase();
      const rest = { emails: m.group.emails.filter((e) => !before.includes(e)) };
      text = groupRecipients(rest, contacts);
    } else text = formatContact(m.contact);
    onChange(`${head ? `${head.trimEnd()} ` : ''}${text ? `${text}, ` : ''}`);
    setOpen(false);
    setActive(0);
  };
  const show = open && matches.length > 0;

  return (
    <div className="relative flex-1">
      <Input
        id={id}
        type="text"
        inputMode="email"
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => (a + 1) % matches.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => (a - 1 + matches.length) % matches.length);
          } else if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            pick(active);
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {show && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Grupos e contatos sugeridos"
          className="absolute top-full right-0 left-0 z-30 mt-1 max-h-72 overflow-auto rounded-md border border-border bg-background p-1 shadow-lg"
        >
          {matches.map((m, i) => (
            <li
              key={m.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(i);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded px-2 py-1.5 text-sm ${i === active ? 'bg-accent' : ''}`}
            >
              {m.kind === 'grupo' ? (
                <span className="flex items-center gap-2">
                  <UsersRound className="size-4 text-primary" aria-hidden />
                  <span className="font-medium">{m.group.name}</span>
                  <span className="text-xs text-muted-foreground">
                    grupo · {m.group.emails.length} e-mail(s)
                  </span>
                </span>
              ) : (
                <>
                  <span className="font-medium">{m.contact.name || m.contact.email}</span>
                  {m.contact.name && (
                    <span className="ml-2 text-xs text-muted-foreground">{m.contact.email}</span>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
