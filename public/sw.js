// Guarda o programa para abrir sem internet. Abre do cache e atualiza em segundo plano.
const CACHE = 'rodocalque-__VERSAO__';
const ARQUIVOS = ['./', './manifest.webmanifest', './icone.svg', './icone-192.png', './icone-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('rodocalque-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request.mode === 'navigate' ? './' : e.request).then((r) => r ?? fetch(e.request)),
  );
});
