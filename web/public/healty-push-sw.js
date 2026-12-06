self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const url = typeof payload.url === 'string' && payload.url.startsWith('/app/') ? payload.url : '/app/pengingat';
  event.waitUntil(self.registration.showNotification('Pengingat BantuSehat', {
    body: 'Buka aplikasi untuk melihat jadwal Anda.',
    tag: typeof payload.tag === 'string' ? payload.tag : 'healty-reminder',
    data: { url },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/app/pengingat';
  event.waitUntil(self.clients.openWindow(url));
});
