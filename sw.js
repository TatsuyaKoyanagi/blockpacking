/* はこづめ工場: オフラインでも遊べるようにする
 * - ページ本体(index.html)は、つながっていれば毎回新しいものを取り、だめなら保存済みを使う
 * - フォントやアイコンは保存済みを使う。これらを差し替えたときだけ VERSION の数字を上げる */
const VERSION = 'v1';
const PREFIX = 'hakozume-';
const CACHE = PREFIX + VERSION;
const FILES = ['./', 'manifest.webmanifest', 'font-title.woff2', 'font-text.woff2',
               'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-apple-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 同じ github.io にある別サイトの保存分には触らない
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const fresh = async req => {
  const cache = await caches.open(CACHE);
  const net = fetch(req, { cache: 'no-cache' }).then(res => {
    if (!res.ok) throw new Error(res.status);
    return cache.put('./', res.clone()).then(() => res);
  });
  const slow = new Promise((_, ng) => setTimeout(() => ng(new Error('slow')), 3000));   // 電波が弱いときは待たない
  try {
    return await Promise.race([net, slow]);
  } catch {
    net.catch(() => {});
    return (await cache.match('./')) || net;
  }
};

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isPage = e.request.mode === 'navigate';
  const root = new URL('./', location).pathname;
  if (isPage && (url.pathname === root || url.pathname === root + 'index.html')) {
    e.respondWith(fresh(e.request));
  } else if (!isPage) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
  }
});
