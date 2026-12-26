// Bộ nhớ đệm cho trang trình chiếu dự phòng: mở được /du-phong ngay cả khi mất mạng
const C = 'cc-fallback-v1';
const FILES = ['/du-phong', '/css/style.css', '/css/city.css', '/css/fonts.css', '/js/fallback.js', '/js/common.js', '/js/qview.js', '/js/shared/city.mjs', '/img/icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  // ưu tiên mạng, mất mạng thì dùng bản đã lưu
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
