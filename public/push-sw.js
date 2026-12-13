/* Push notifications for Home (formerly Life App) (phase 5). Loaded by the generated service worker (importScripts). */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  // iOS requires every push to show a notification.
  event.waitUntil(
    self.registration.showNotification(data.title || 'Home', {
      body: data.body || '',
      tag: data.tag || undefined,
      icon: '/life-app/pwa-192x192.png',
      badge: '/life-app/pwa-64x64.png',
      data: { url: data.url || '/life-app/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/life-app/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.location.origin + '/life-app/'));
      if (open) return open.focus().then((w) => (w && 'navigate' in w ? w.navigate(url) : w));
      return self.clients.openWindow(url);
    }),
  );
});
