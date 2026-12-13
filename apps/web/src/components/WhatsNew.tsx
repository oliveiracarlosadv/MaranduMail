import { Button } from '@marandu/ui';
import { Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { notesSince } from '../lib/release-notes';
import { updateSettings } from '../lib/settings';

/** Tela exibida uma vez depois que o app foi atualizado para uma versão nova. */
export function WhatsNew({ lastSeenVersion }: { lastSeenVersion: string }) {
  const notes = notesSince(lastSeenVersion, __APP_VERSION__);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => void updateSettings({ lastSeenVersion: __APP_VERSION__ });

  useEffect(() => {
    button.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void updateSettings({ lastSeenVersion: __APP_VERSION__ });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#4a5446] via-[#262c23] to-[#12150f] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="novidades-titulo"
        className="w-full max-w-md rounded-2xl border border-border bg-background p-6 text-center shadow-2xl"
      >
        <img
          src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
          alt=""
          className="mx-auto mb-3 size-20 rounded-2xl shadow-lg"
        />
        <p className="flex items-center justify-center gap-1.5 text-xs font-semibold tracking-widest text-primary uppercase">
          <Sparkles className="size-4" /> Versão {__APP_VERSION__}
        </p>
        <h2 id="novidades-titulo" className="mt-1 text-xl font-semibold">
          O MARANDU MAIL foi atualizado
        </h2>
        <div className="mt-4 max-h-[50vh] space-y-4 overflow-y-auto text-left">
          {notes.map((n) => (
            <section key={n.version}>
              {notes.length > 1 && (
                <h3 className="mb-1 text-sm font-semibold">Versão {n.version}</h3>
              )}
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {n.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Button ref={button} size="lg" className="mt-6 w-full" onClick={close}>
          Continuar
        </Button>
      </div>
    </div>
  );
}
