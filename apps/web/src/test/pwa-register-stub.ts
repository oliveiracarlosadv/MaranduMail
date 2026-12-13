// Substitui o módulo virtual do vite-plugin-pwa nos testes (o Service Worker só existe no build).
export function useRegisterSW(_options?: unknown) {
  return {
    needRefresh: [false, () => {}] as const,
    offlineReady: [false, () => {}] as const,
    updateServiceWorker: async () => {},
  };
}
