import { useEffect, useState } from 'react';
import { prepareGoogle } from '../providers/google-auth';
import { useSettings } from './settings';

/** ID do cliente do Google em uso (Configurações ou build) e pré-carregamento da entrada do Google. */
export function useGoogleClientId(): string {
  const { googleClientId } = useSettings();
  return googleClientId.trim() || (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
}

/** Carrega o script do Google antes do clique, para a janela de entrada não ser bloqueada. */
export function usePrepareGoogle(enabled: boolean): { ready: boolean; error: string | null } {
  const [state, setState] = useState<{ ready: boolean; error: string | null }>({
    ready: false,
    error: null,
  });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    prepareGoogle().then(
      () => alive && setState({ ready: true, error: null }),
      (e: unknown) =>
        alive &&
        setState({ ready: false, error: e instanceof Error ? e.message : 'Falha ao carregar.' }),
    );
    return () => {
      alive = false;
    };
  }, [enabled]);
  return state;
}
