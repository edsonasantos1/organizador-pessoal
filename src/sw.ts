/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import type { PrecacheEntry } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<PrecacheEntry | string> };

// App offline: guarda todos os arquivos do app e responde a navegação com o index.html.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

self.skipWaiting();
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// ---------- Aviso de backup atrasado (em segundo plano) ----------

const DAY = 86_400_000;
const REMINDER_DAYS = 7;

function readMeta(): Promise<Record<string, number>> {
  return new Promise((resolve) => {
    const req = indexedDB.open('OrganizadorPessoal');
    req.onerror = () => resolve({});
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('meta')) return resolve({});
      const out: Record<string, number> = {};
      const cur = db.transaction('meta').objectStore('meta').openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return resolve(out);
        out[c.value.key] = c.value.value;
        c.continue();
      };
      cur.onerror = () => resolve(out);
    };
  });
}

function writeMeta(key: string, value: number): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.open('OrganizadorPessoal');
    req.onerror = () => resolve();
    req.onsuccess = () => {
      const tx = req.result.transaction('meta', 'readwrite');
      tx.objectStore('meta').put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    };
  });
}

async function checkBackup(): Promise<void> {
  const meta = await readMeta();
  const last = meta.lastBackupAt;
  if (!last) return; // sem histórico: o app avisa quando for aberto
  const now = Date.now();
  const days = Math.floor((now - last) / DAY);
  if (days < REMINDER_DAYS || now - (meta.lastReminderAt ?? 0) < REMINDER_DAYS * DAY) return;
  await self.registration.showNotification('Organizador: faça um backup', {
    body: `Faz ${days} dias sem backup das suas notas. Toque para abrir e fazer agora.`,
    icon: 'pwa-192x192.png',
    badge: 'pwa-192x192.png',
    tag: 'backup',
    data: { url: './?backup' },
  });
  await writeMeta('lastReminderAt', now);
}

self.addEventListener('periodicsync', ((e: ExtendableEvent & { tag: string }) => {
  if (e.tag === 'verificar-backup') e.waitUntil(checkBackup());
}) as EventListener);

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data?.url as string) ?? './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list[0] as WindowClient | undefined;
      return open ? open.navigate(url).then((c) => c?.focus()) : self.clients.openWindow(url);
    }),
  );
});
