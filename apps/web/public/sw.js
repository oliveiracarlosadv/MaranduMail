/* global self, caches */
// O MARANDU MAIL deixou de ser instalável pelo navegador (agora é só app de computador).
// Este arquivo substitui o antigo Service Worker: apaga os caches dele e se remove.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const c of clients) c.navigate(c.url);
    })(),
  );
});
