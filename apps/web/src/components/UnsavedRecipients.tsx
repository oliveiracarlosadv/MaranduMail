import { Button, Input } from '@marandu/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { parseRecipientsInput } from '../providers/addresses';
import { saveContact } from '../lib/contacts';
import { db } from '../lib/db';

/** Destinatários que ainda não estão nos Contatos, com opção de salvar ali mesmo. */
export function UnsavedRecipients({ fields }: { fields: string[] }) {
  const typed = fields.flatMap((f) => parseRecipientsInput(f).ok);
  const unique = [...new Map(typed.map((a) => [a.address.toLowerCase(), a])).values()];
  const saved = useLiveQuery(
    async () =>
      new Set(
        (await db.contacts.bulkGet(unique.map((a) => a.address.toLowerCase())))
          .filter(Boolean)
          .map((c) => c!.id),
      ),
    [unique.map((a) => a.address).join('|')],
  );
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState('');
  if (!saved) return null;
  const missing = unique.filter((a) => !saved.has(a.address.toLowerCase()));
  if (!missing.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs sm:ml-[5.5rem]">
      <span className="text-muted-foreground">Não estão nos Contatos:</span>
      {missing.map((a) =>
        open === a.address ? (
          <form
            key={a.address}
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              void saveContact({ email: a.address, ...(name.trim() ? { name: name.trim() } : {}) });
              setOpen(null);
            }}
          >
            <Input
              autoFocus
              aria-label={`Nome de ${a.address}`}
              placeholder="Nome completo"
              className="h-7 w-48 text-xs"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button type="submit" size="sm" className="h-7">
              Salvar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7"
              onClick={() => setOpen(null)}
            >
              Cancelar
            </Button>
          </form>
        ) : (
          <button
            key={a.address}
            type="button"
            className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 hover:border-primary hover:text-primary"
            title="Salvar nos Contatos"
            onClick={() => {
              setOpen(a.address);
              setName(a.name ?? '');
            }}
          >
            <UserPlus className="size-3" aria-hidden /> {a.address}
          </button>
        ),
      )}
    </div>
  );
}
