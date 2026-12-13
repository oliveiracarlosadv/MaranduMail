import { Button } from '@marandu/ui';
import { CheckCircle2, Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useInstall } from '../lib/install';
import { InstallInstructions } from './InstallInstructions';

/** Abre a janela de instalação quando o endereço tem ?instalar (link do portal). */
function wantsInstallFromUrl(): boolean {
  return new URLSearchParams(window.location.search).has('instalar');
}

/**
 * Botão "Instalar o app" do topo. Some quando o app já está instalado.
 * Onde o navegador permite, abre a instalação de verdade; nos outros, mostra o passo a passo.
 */
export function InstallButton() {
  const { state, install } = useInstall();
  const [open, setOpen] = useState(wantsInstallFromUrl);
  const [result, setResult] = useState<'ok' | 'cancelado' | null>(null);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!wantsInstallFromUrl()) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('instalar');
    window.history.replaceState(window.history.state, '', url);
  }, []);

  useEffect(() => {
    if (!open) return;
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (state === 'installed' && !open) return null;

  return (
    <>
      <Button
        size="sm"
        className="shrink-0 bg-gradient-to-b from-[#8db04f] to-[#3d5a25] font-semibold text-white shadow-[0_0_14px_rgb(141_176_79/0.45)] hover:brightness-110"
        onClick={() => {
          setResult(null);
          setOpen(true);
        }}
      >
        <Download />
        <span className="hidden sm:inline">Instalar o app</span>
        <span className="sm:hidden">Instalar</span>
      </Button>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="instalar-titulo"
            className="relative w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-2xl"
          >
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2"
              aria-label="Fechar"
              onClick={() => setOpen(false)}
            >
              <X />
            </Button>
            <div className="mb-4 flex items-center gap-3">
              <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-12" />
              <h2 id="instalar-titulo" className="text-lg font-semibold">
                Instalar o MARANDU MAIL
              </h2>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Instalado, ele abre em janela própria, ganha ícone na tela inicial ou no Dock e
              funciona mesmo sem internet. Não ocupa quase nada de espaço.
            </p>
            {state === 'installed' || result === 'ok' ? (
              <p className="flex items-center gap-2 font-medium text-primary">
                <CheckCircle2 className="size-5" /> Pronto! O app está instalado.
              </p>
            ) : state === 'available' ? (
              <div className="space-y-2">
                <Button
                  ref={primary}
                  size="lg"
                  className="w-full"
                  onClick={() => void install().then((ok) => setResult(ok ? 'ok' : 'cancelado'))}
                >
                  <Download /> Instalar agora
                </Button>
                {result === 'cancelado' && (
                  <p className="text-sm text-muted-foreground">
                    Instalação cancelada. Você pode tentar de novo quando quiser.
                  </p>
                )}
              </div>
            ) : (
              <>
                <p className="mb-2 text-sm font-medium">
                  Seu navegador instala pelo menu dele. Siga o passo a passo:
                </p>
                <InstallInstructions />
                <Button ref={primary} className="mt-4 w-full" onClick={() => setOpen(false)}>
                  Entendi
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
