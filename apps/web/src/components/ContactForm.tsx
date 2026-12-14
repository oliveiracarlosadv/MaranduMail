import { Button, Input, Label } from '@marandu/ui';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { renameContact, saveContact, type ContactInput } from '../lib/contacts';
import type { ContactRecord } from '../lib/db';

const EMPTY: ContactInput = { email: '', name: '', phone: '', company: '', notes: '' };

export function ContactForm({
  initial,
  prefill,
  onDone,
  idPrefix = 'ct',
}: {
  initial: ContactRecord | null;
  /** Dados já conhecidos (ex.: nome e e-mail de quem mandou a mensagem). */
  prefill?: Partial<ContactInput>;
  onDone: (saved: boolean) => void;
  idPrefix?: string;
}) {
  const [v, setV] = useState<ContactInput>(
    initial
      ? {
          email: initial.email,
          name: initial.name,
          phone: initial.phone ?? '',
          company: initial.company ?? '',
          notes: initial.notes ?? '',
        }
      : { ...EMPTY, ...prefill },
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
          .then(() => onDone(true))
          .catch((err: Error) => setError(err.message));
      }}
    >
      <h2 className="text-base font-semibold sm:col-span-2">
        {initial ? 'Editar contato' : 'Novo contato'}
      </h2>
      <div>
        <Label htmlFor={`${idPrefix}-name`}>Nome</Label>
        <Input
          id={`${idPrefix}-name`}
          autoFocus
          value={v.name}
          maxLength={120}
          onChange={(e) => set({ name: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-email`}>E-mail</Label>
        <Input
          id={`${idPrefix}-email`}
          type="email"
          required
          value={v.email}
          onChange={(e) => set({ email: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-phone`}>Telefone</Label>
        <Input
          id={`${idPrefix}-phone`}
          type="tel"
          value={v.phone}
          maxLength={40}
          onChange={(e) => set({ phone: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}-company`}>Empresa</Label>
        <Input
          id={`${idPrefix}-company`}
          value={v.company}
          maxLength={120}
          onChange={(e) => set({ company: e.target.value })}
        />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`${idPrefix}-notes`}>Observações</Label>
        <textarea
          id={`${idPrefix}-notes`}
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
        <Button type="button" variant="outline" onClick={() => onDone(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/** Janela com o formulário completo de contato (nome, e-mail, telefone, empresa, observações). */
export function ContactDialog({
  prefill,
  onClose,
}: {
  prefill: Partial<ContactInput>;
  onClose: (saved: boolean) => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[10vh]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Novo contato"
        className="w-full max-w-xl shadow-xl"
      >
        <ContactForm initial={null} prefill={prefill} onDone={onClose} idPrefix="novo-ct" />
      </div>
    </div>,
    document.body,
  );
}
