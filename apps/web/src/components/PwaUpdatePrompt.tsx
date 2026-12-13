import { Button } from '@marandu/ui';
import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** Por quanto tempo depois de abrir o app uma atualização encontrada é aplicada na hora. */
const OPENING_WINDOW_MS = 20_000;
/** Verificação periódica enquanto o app fica aberto. */
const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * Registra o Service Worker e mantém o app atualizado:
 * - ao abrir, procura uma versão nova e, se houver, instala e recarrega na hora
 *   (mostrando "Atualizando…"); depois aparece a tela de novidades;
 * - se a versão nova surgir com o app já em uso, ela é aplicada na próxima vez
 *   que o app for aberto ou voltar a ficar visível, para não interromper o usuário.
 *   Também dá para atualizar na hora pelo aviso.
 */
export function PwaUpdatePrompt() {
  const [updating, setUpdating] = useState(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {});
      };
      check();
      window.setInterval(check, CHECK_EVERY_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });

  // Atualização encontrada logo na abertura: aplica na hora.
  useEffect(() => {
    if (!needRefresh || performance.now() > OPENING_WINDOW_MS) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mostra a tela de "Atualizando…" antes de recarregar
    setUpdating(true);
    void updateServiceWorker(true);
  }, [needRefresh, updateServiceWorker]);

  // Encontrada com o app em uso: aplica quando o app voltar a ser aberto.
  useEffect(() => {
    if (!needRefresh) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setUpdating(true);
      void updateServiceWorker(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [needRefresh, updateServiceWorker]);

  useEffect(() => {
    if (!offlineReady) return;
    const id = window.setTimeout(() => setOfflineReady(false), 6000);
    return () => window.clearTimeout(id);
  }, [offlineReady, setOfflineReady]);

  if (updating) {
    return (
      <div
        role="status"
        className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#4a5446] via-[#262c23] to-[#12150f] text-[#f2f4ee]"
      >
        <img
          src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
          alt=""
          className="size-24 rounded-3xl shadow-2xl"
        />
        <p className="flex items-center gap-2 text-lg font-semibold">
          <RefreshCw className="size-5 animate-spin motion-reduce:animate-none" />
          Atualizando o MARANDU MAIL…
        </p>
        <p className="text-sm text-[#c9cfc3]">Só um instante. Seus dados continuam no aparelho.</p>
      </div>
    );
  }

  if (!needRefresh && !offlineReady) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-30 flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm shadow-lg sm:left-auto sm:max-w-sm"
    >
      <p className="flex-1">
        {needRefresh
          ? 'Há uma versão nova. Ela será instalada na próxima vez que você abrir o app.'
          : 'Pronto! O app agora abre mesmo sem internet.'}
      </p>
      {needRefresh && (
        <Button
          size="sm"
          onClick={() => {
            setUpdating(true);
            void updateServiceWorker(true);
          }}
        >
          Atualizar agora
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
