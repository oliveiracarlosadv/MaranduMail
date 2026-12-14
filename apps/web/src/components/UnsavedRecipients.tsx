import { useLiveQuery } from 'dexie-react-hooks';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { parseRecipientsInput } from '../providers/addresses';
import { ContactDialog } from './ContactForm';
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
  const [open, setOpen] = useState<{ address: string; name?: string } | null>(null);
  if (!saved) return null;
  const missing = unique.filter((a) => !saved.has(a.address.toLowerCase()));
  if (!missing.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs sm:ml-[5.5rem]">
      <span className="text-muted-foreground">Não estão nos Contatos:</span>
      {missing.map((a) => (
        <button
          key={a.address}
          type="button"
          className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 hover:border-primary hover:text-primary"
          title="Salvar nos Contatos (abre a ficha do contato)"
          onClick={() => setOpen({ address: a.address, ...(a.name ? { name: a.name } : {}) })}
        >
          <UserPlus className="size-3" aria-hidden /> {a.address}
        </button>
      ))}
      {open && (
        <ContactDialog
          prefill={{ email: open.address, name: open.name ?? '' }}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
