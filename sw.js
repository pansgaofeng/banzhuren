/* 班主任个人工作台 —— PWA Service Worker（离线缓存应用外壳） */
const CACHE = 'wb-banzhuren-v1';
const ASSETS = [
  './',
  './index.html',
  './class-advisor-workbench.html',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS).catch(() => {})).then(() => {})
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 导航请求：先网络，失败回退缓存（保证离线可打开）
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(CACHE);
        try { c.put('./index.html', fresh.clone()); c.put('./', fresh.clone()); } catch (_) {}
        return fresh;
      } catch (_) {
        const c = await caches.open(CACHE);
        return (await c.match('./index.html')) ||
               (await c.match('./')) ||
               (await c.match('./class-advisor-workbench.html')) ||
               Response.error();
      }
    })());
    return;
  }

  // 静态资源：缓存优先，命中后后台更新
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    if (hit) {
      fetch(req).then((fresh) => { if (fresh && fresh.ok) c.put(req, fresh.clone()); }).catch(() => {});
      return hit;
    }
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) c.put(req, fresh.clone());
      return fresh;
    } catch (_) {
      return Response.error();
    }
  })());
});
