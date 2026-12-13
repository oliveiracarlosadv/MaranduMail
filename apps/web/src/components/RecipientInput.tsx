import { Input } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useMemo, useState } from 'react';
import { formatContact } from '../lib/contacts';
import { db } from '../lib/db';

/** Campo de destinatários com sugestões dos contatos salvos (para o último endereço digitado). */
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
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const lastComma = Math.max(value.lastIndexOf(','), value.lastIndexOf(';'));
  const head = lastComma >= 0 ? value.slice(0, lastComma + 1) : '';
  const term = value
    .slice(lastComma + 1)
    .trim()
    .toLocaleLowerCase('pt-BR');

  const matches = useMemo(() => {
    if (term.length < 1) return [];
    const already = value.toLowerCase();
    return contacts
      .filter(
        (c) =>
          (c.email.includes(term) || c.name.toLocaleLowerCase('pt-BR').includes(term)) &&
          !already.slice(0, head.length).includes(c.email),
      )
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt - a.updatedAt)
      .slice(0, 8);
  }, [contacts, term, value, head.length]);

  const pick = (i: number) => {
    const c = matches[i];
    if (!c) return;
    onChange(`${head ? `${head.trimEnd()} ` : ''}${formatContact(c)}, `);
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
          aria-label="Contatos sugeridos"
          className="absolute top-full right-0 left-0 z-30 mt-1 max-h-72 overflow-auto rounded-md border border-border bg-background p-1 shadow-lg"
        >
          {matches.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(i);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded px-2 py-1.5 text-sm ${i === active ? 'bg-accent' : ''}`}
            >
              <span className="font-medium">{c.name || c.email}</span>
              {c.name && <span className="ml-2 text-xs text-muted-foreground">{c.email}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
