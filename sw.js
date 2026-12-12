// 離線快取：只快取 App 本身的檔案，不碰任何行程資料
const V = 'ting-cal-v6';
const FILES = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/db.js', 'js/date.js', 'js/lunar.js', 'js/data.js', 'js/holidays.js', 'js/parse.js', 'js/recur.js', 'js/ics.js', 'js/themes.js', 'js/ai.js', 'js/s2t.js', 'js/vendor/opencc-cn2t.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 先用快取開啟，背景下載新版，下次開啟就是新版
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(r => {
    const f = fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }).catch(() => r);
    return r || f;
  })));
});
