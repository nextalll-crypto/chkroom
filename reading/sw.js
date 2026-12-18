// 앱처럼 설치되기 위한 서비스 워커 (기록은 다루지 않음, 화면 파일만 저장)
const CACHE = 'ivy-library-v2';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './zxing.min.js', './supabase.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// 인터넷이 되면 최신 화면을, 안 되면 저장해 둔 화면을 보여줌
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
