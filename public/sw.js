// يشغل الموقع بدون نت: يحفظ ملفات الموقع ويفتح آخر نسخة
const CACHE = 'tk-v2';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icon.svg']))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // لا نخزن طلبات GitHub API وقوقل (البيانات تنحفظ في localStorage)
  if (url.hostname === 'api.github.com' || url.hostname.endsWith('googleapis.com') && !url.hostname.startsWith('fonts') || url.hostname === 'accounts.google.com') return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', cp)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin || url.hostname.includes('fonts.g') || url.hostname.endsWith('ytimg.com')) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
// الضغط على الإشعار يفتح الصفحة
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = './' + ((e.notification.data && e.notification.data.url) || '#/today');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
