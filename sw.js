/* Life OS service worker: hanya untuk notifikasi. Tidak menyimpan data pribadi di cache. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const url = typeof d.url === 'string' && /^\/(?![\/\\])[^\s\\]*$/.test(d.url) ? d.url : '/';
  e.waitUntil(self.registration.showNotification(String(d.title || 'Life OS').slice(0, 120), {
    body: String(d.body || '').slice(0, 400),
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin) {
        await w.focus();
        if ('navigate' in w) return w.navigate(url);
        return undefined;
      }
    }
    return self.clients.openWindow(url);
  })());
});
