import { Button } from '@marandu/ui';
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** Registra o Service Worker e avisa quando há uma nova versão do app. */
export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  // O aviso de "pronto para uso offline" some sozinho; o de nova versão espera a decisão do usuário.
  useEffect(() => {
    if (!offlineReady) return;
    const id = window.setTimeout(() => setOfflineReady(false), 6000);
    return () => window.clearTimeout(id);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-30 flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm shadow-lg sm:left-auto sm:max-w-sm"
    >
      <p className="flex-1">
        {needRefresh
          ? 'Há uma nova versão do MARANDU MAIL.'
          : 'Pronto! O app agora abre mesmo sem internet.'}
      </p>
      {needRefresh && (
        <Button size="sm" onClick={() => void updateServiceWorker(true)}>
          Atualizar
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setNeedRefresh(false);
          setOfflineReady(false);
        }}
      >
        Fechar
      </Button>
    </div>
  );
}
